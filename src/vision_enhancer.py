"""
AgriVision AI - Precision Edge-Vision Enhancer & Multi-Leaf Salience Pipeline
Provides:
1. Adaptive unsharp deblurring & CLAHE luminance equalization for motion/defocus blur.
2. Foliar Excess-Green (ExG) segmentation for multi-leaf field images.
3. Sharpest-leaf Region-of-Interest (RoI) auto-cropping to isolate individual leaves from crowded canopy.
4. Multi-scale patch fusion (TTA) for high-precision inference on AMD RX 580 DirectML.
"""
import cv2
import numpy as np
from PIL import Image
from typing import Tuple, List, Dict, Optional


class PrecisionVisionEnhancer:
    """
    Intelligent preprocessor that restores blurry leaf photos and extracts
    individual in-focus leaves from crowded, multi-leaf field canopies.
    """
    def __init__(self, target_size: int = 224):
        self.target_size = target_size

    def measure_sharpness(self, img_bgr: np.ndarray) -> float:
        """Computes the Laplacian variance of the image (sharpness metric)."""
        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        return float(cv2.Laplacian(gray, cv2.CV_64F).var())

    def adaptive_deblur(self, img_bgr: np.ndarray) -> Tuple[np.ndarray, float, bool]:
        """
        Detects blur severity and applies dynamic unsharp masking + CLAHE luminance reconstruction.
        Returns: (enhanced_bgr, initial_sharpness, was_deblurred)
        """
        initial_sharpness = self.measure_sharpness(img_bgr)
        was_deblurred = False

        # If sharpness is below 600, photo suffers from camera blur, phone shake, or bokeh
        if initial_sharpness < 750.0:
            was_deblurred = True
            # Compute adaptive strength: blurrier images get stronger edge amplification
            blur_factor = max(0.6, min(2.5, 750.0 / max(initial_sharpness, 40.0)))
            
            # 1. Unsharp Masking
            gaussian = cv2.GaussianBlur(img_bgr, (0, 0), sigmaX=2.0)
            unsharp = cv2.addWeighted(img_bgr, 1.0 + blur_factor * 0.7, gaussian, -blur_factor * 0.7, 0)
            
            # 2. CLAHE on L channel in LAB color space to penetrate sunlight glare & canopy shadows
            lab = cv2.cvtColor(unsharp, cv2.COLOR_BGR2LAB)
            l, a, b = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
            cl = clahe.apply(l)
            enhanced = cv2.cvtColor(cv2.merge((cl, a, b)), cv2.COLOR_LAB2BGR)
            return enhanced, initial_sharpness, was_deblurred
        else:
            # Subtle contrast enhancement even for in-focus leaves to boost lesion texture
            lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB)
            l, a, b = cv2.split(lab)
            clahe = cv2.createCLAHE(clipLimit=1.2, tileGridSize=(8, 8))
            cl = clahe.apply(l)
            enhanced = cv2.cvtColor(cv2.merge((cl, a, b)), cv2.COLOR_LAB2BGR)
            return enhanced, initial_sharpness, was_deblurred

    def extract_salient_leaf_crops(self, img_bgr: np.ndarray) -> List[Dict]:
        """
        Segments foliar canopy via Excess Green Index (ExG = 2G - R - B) and extracts
        individual leaf candidates sorted by sharpness and centrality.
        """
        h, w = img_bgr.shape[:2]
        total_area = w * h

        # Excess Green Index (ExG)
        b, g, r = cv2.split(img_bgr.astype(np.float32))
        exg = 2.0 * g - r - b
        exg = np.clip(exg, 0, 255).astype(np.uint8)

        # Otsu thresholding on ExG
        _, thresh = cv2.threshold(exg, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

        # Morphological closing to seal leaf blade interiors
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        mask = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        candidates = []
        for c in contours:
            area = cv2.contourArea(c)
            # Filter contours: must cover at least 3% of the image to be a distinct leaf
            if area > (total_area * 0.03):
                x, y, cw, ch = cv2.boundingRect(c)
                
                # Add 10% comfortable padding around bounding box to prevent clipping leaf tips
                pad_x = int(cw * 0.10)
                pad_y = int(ch * 0.10)
                x1 = max(0, x - pad_x)
                y1 = max(0, y - pad_y)
                x2 = min(w, x + cw + pad_x)
                y2 = min(h, y + ch + pad_y)

                crop = img_bgr[y1:y2, x1:x2]
                if crop.size > 0:
                    sharpness = self.measure_sharpness(crop)
                    
                    # Distance from center of image (central leaves are usually the target)
                    center_dist = np.hypot((x + cw / 2) - (w / 2), (y + ch / 2) - (h / 2)) / np.hypot(w, h)
                    
                    # Salience score: combines area, sharpness, and centrality
                    salience = (area / total_area) * 0.4 + (min(sharpness, 1000.0) / 1000.0) * 0.4 + (1.0 - center_dist) * 0.2
                    
                    candidates.append({
                        "crop_bgr": crop,
                        "bbox": (x1, y1, x2 - x1, y2 - y1),
                        "area": area,
                        "sharpness": sharpness,
                        "salience": salience
                    })

        # Sort candidates by salience descending
        candidates.sort(key=lambda item: item["salience"], reverse=True)
        return candidates

    def prepare_multiscale_inputs(
        self,
        image_input: Image.Image
    ) -> Dict:
        """
        Generates enhanced multi-scale input patches:
        1. Full frame (enhanced & deblurred)
        2. Primary salient leaf RoI (isolated in-focus leaf from crowded canopy)
        3. High-resolution center crop
        """
        # Convert PIL to BGR
        rgb_np = np.array(image_input.convert("RGB"))
        bgr_np = cv2.cvtColor(rgb_np, cv2.COLOR_RGB2BGR)

        # 1. Deblur & Luminance Equalization
        enhanced_bgr, initial_sharpness, was_deblurred = self.adaptive_deblur(bgr_np)

        # 2. Extract Salient Leaf Crops (Multi-Leaf Handling)
        leaf_candidates = self.extract_salient_leaf_crops(enhanced_bgr)

        h, w = enhanced_bgr.shape[:2]
        patches = []

        # Patch A: Global Enhanced View
        patch_global = cv2.resize(enhanced_bgr, (self.target_size, self.target_size), interpolation=cv2.INTER_AREA)
        patches.append({
            "name": "Global Canopy View",
            "img_bgr": patch_global,
            "weight": 0.35
        })

        # Patch B: Primary Salient Leaf RoI (Top Leaf in Multi-Leaf Scenes)
        if leaf_candidates:
            primary_leaf = leaf_candidates[0]
            salient_crop = primary_leaf["crop_bgr"]
            patch_salient = cv2.resize(salient_crop, (self.target_size, self.target_size), interpolation=cv2.INTER_CUBIC)
            patches.append({
                "name": "Primary Salient Leaf RoI",
                "img_bgr": patch_salient,
                "weight": 0.45
            })
            display_leaf_roi = cv2.cvtColor(salient_crop, cv2.COLOR_BGR2RGB)
        else:
            # Fallback to center 75% crop
            cy1, cy2 = int(h * 0.12), int(h * 0.88)
            cx1, cx2 = int(w * 0.12), int(w * 0.88)
            center_crop = enhanced_bgr[cy1:cy2, cx1:cx2]
            patch_salient = cv2.resize(center_crop, (self.target_size, self.target_size), interpolation=cv2.INTER_CUBIC)
            patches.append({
                "name": "Center Focus Crop",
                "img_bgr": patch_salient,
                "weight": 0.45
            })
            display_leaf_roi = cv2.cvtColor(center_crop, cv2.COLOR_BGR2RGB)

        # Patch C: Center 60% Zoom (Micro-texture & Lesion Focus)
        zy1, zy2 = int(h * 0.20), int(h * 0.80)
        zx1, zx2 = int(w * 0.20), int(w * 0.80)
        zoom_crop = enhanced_bgr[zy1:zy2, zx1:zx2]
        patch_zoom = cv2.resize(zoom_crop, (self.target_size, self.target_size), interpolation=cv2.INTER_CUBIC)
        patches.append({
            "name": "Micro-Texture Focus",
            "img_bgr": patch_zoom,
            "weight": 0.20
        })

        # Calculate final sharpness
        final_sharpness = self.measure_sharpness(enhanced_bgr)

        return {
            "patches": patches,
            "initial_sharpness": initial_sharpness,
            "final_sharpness": final_sharpness,
            "was_deblurred": was_deblurred,
            "leaf_count": len(leaf_candidates),
            "display_roi": Image.fromarray(display_leaf_roi),
            "enhanced_image": Image.fromarray(cv2.cvtColor(enhanced_bgr, cv2.COLOR_BGR2RGB))
        }

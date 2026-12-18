import React from 'react';
import { Composition } from 'remotion';
import { AgriVisionDemo } from './AgriVisionDemo';
import manifest from './voiceover_manifest.json';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="AgriVisionDemo"
      component={AgriVisionDemo}
      durationInFrames={manifest.totalFrames}
      fps={manifest.fps}
      width={manifest.width}
      height={manifest.height}
    />
  );
};

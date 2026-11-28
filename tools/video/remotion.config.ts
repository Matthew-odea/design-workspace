import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
// The default JPEG quality (80) smears the small UI text in the footage; 95 keeps it crisp (as gtm-tooling found).
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);

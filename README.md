# VISIONX AI — See. Understand. Interact. Create.

Real-time browser-based Computer Vision, Facial Analysis, Multi-Object Detection, Hand Gesture Recognition, Air Drawing Studio, and Hands-Free Interaction Dashboard.

## Key Capabilities

1. **Real-Time Facial Analysis (`MediaPipe Face Landmarker`)**
   - 478-point 3D facial landmark tracking & contour mesh overlay
   - Eye Aspect Ratio (EAR), blink counter, and eye closure duration (ms)
   - Mouth Aspect Ratio (MAR), mouth opening detection, and smile analysis
   - 3D Head Pose estimation (Pitch, Yaw, Roll) from facial transformation matrices
   - Visible facial expression cue classification (Happy, Sad, Angry, Surprised, Neutral, Fearful, Disgusted) using 52 neural blendshape scores
   - Optional consent-based local face identification using scale-invariant geometric embeddings stored strictly in browser `localStorage`

2. **Multi-Object Detection & Tracking (`TensorFlow.js COCO-SSD`)**
   - Simultaneous detection across 80 COCO object classes (`lite_mobilenet_v2` and `mobilenet_v2`)
   - Cross-frame IoU + centroid multi-object tracker with consistent Track IDs
   - Per-class object counts, configurable confidence threshold, and class filters

3. **Advanced Hand Gesture Tracking (`MediaPipe Hand Landmarker`)**
   - Real-time 21-landmark left/right hand tracking for up to 2 hands
   - Phalanx angle & palm-normalized feature extraction
   - Recognizes: Open Palm, Closed Fist, Pinch, Thumbs Up, Thumbs Down, Peace Sign, OK Sign, Pointing, Rock Sign, Swipe Left, Swipe Right, Two-Hand Spread, Two-Hand Pause

4. **Air Drawing Studio & Automatic Shape Recognition**
   - Real-time index-fingertip drawing with exponential trajectory smoothing
   - Draw vs Navigation mode, brush sizes, color swatches, eraser, undo/redo, PNG export
   - Automatic geometric recognition for 12 shapes (Straight Line, Circle, Oval, Triangle, Square, Rectangle, Pentagon, Hexagon, Star, Heart, Arrow, Spiral) with optional clean geometry replacement

5. **Hand-Controlled YouTube & Google Search Workspaces**
   - Centralized Smart Gesture Control Engine with mode isolation, temporal stability windows, per-action debouncing, and Emergency Stop kill-switch
   - Embedded YouTube player and queue navigated via hand gestures
   - Virtual A–Z / 0–9 keyboard controlled by index-finger pointing and pinch stabilization, plus explicit confirmation before opening Google Search

## Privacy & Execution Boundaries

- **Privacy-First**: Camera access requires explicit user activation. No frames are recorded or uploaded to external servers. Biometric face matching is opt-in and stored locally.
- **Hosted Browser App vs Local Desktop**: Browser sandboxes disallow direct OS-wide mouse/keyboard control from hosted web pages. The web app executes real-time CV inference locally via WebAssembly/WebGL and controls the integrated YouTube and Google Search workspaces safely inside the browser.

## Development

```bash
npm install
npm run dev
```

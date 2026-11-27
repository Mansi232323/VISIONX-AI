# VISIONX AI
### See. Understand. Interact. Create.

**An Interactive, Real-Time Computer Vision & AI Experience**

VISIONX AI is a browser-based computer vision platform that transforms a webcam into an intelligent, hands-free interaction system. Combining facial landmark analysis, multi-object detection, hand gesture recognition, air drawing, and gesture-controlled browser workspaces, it brings multiple AI-powered experiences together in one interactive dashboard.

> **See the world. Understand visual signals. Interact naturally. Create with your hands.**

---

## ✨ Project Highlights

| Module | Technology | Core Functionality |
|---|---|---|
| Facial Analysis | MediaPipe Face Landmarker | 3D landmarks, blink analysis, head pose, expression cues |
| Object Detection | TensorFlow.js COCO-SSD | Multi-object detection and tracking |
| Hand Tracking | MediaPipe Hand Landmarker | 21-point landmark detection, two-hand tracking |
| Gesture Recognition | Computer Vision + ML | Static and dynamic hand gesture classification |
| Air Drawing | OpenCV concepts + JavaScript Canvas | Draw and recognize shapes in the air |
| Smart Interaction | Gesture Control Engine | Hands-free browser interaction |
| YouTube Workspace | Browser APIs + Gesture Engine | Gesture-based video controls |
| Virtual Keyboard | Hand Landmark Tracking | Hands-free search input |
| Dashboard | HTML, CSS, JavaScript | Live analytics and interactive visualization |

---

## 🚀 Key Features

### 1. Real-Time Facial Analysis

Powered by **MediaPipe Face Landmarker**.

- 478-point 3D facial landmark tracking.
- Live facial mesh and contour visualization.
- Eye Aspect Ratio (EAR) calculation.
- Blink counter and eye-closure duration.
- Mouth Aspect Ratio (MAR) and mouth-opening detection.
- Smile-related facial cues.
- 3D head-pose estimation: Pitch, Yaw, and Roll.
- Facial blendshape analysis using 52 blendshape scores.
- Visible expression-cue estimates: Happy, Sad, Angry, Surprised, Neutral, Fearful, and Disgusted.

**Important:** Expression outputs are estimates based on visible facial movements, not definitive measurements of a person's actual emotions.

### 2. Multi-Object Detection & Tracking

Powered by **TensorFlow.js COCO-SSD**.

- Simultaneous detection of multiple objects.
- Support for 80 COCO object categories.
- Model options: Lite MobileNet V2 and MobileNet V2.
- Bounding boxes and confidence scores.
- Cross-frame IoU and centroid-based object tracking.
- Consistent Track IDs across frames.
- Live object counts and category statistics.
- Adjustable confidence threshold and class filters.

### 3. Advanced Hand Gesture Tracking

Powered by **MediaPipe Hand Landmarker**.

- 21 hand landmarks per detected hand.
- Left/right hand identification.
- Tracking of up to two hands.
- Finger joint and phalanx angle calculations.
- Palm-normalized feature extraction.
- Real-time gesture classification.

**Supported gestures:**

| Gesture | Intended Interaction |
|---|---|
| Open Palm | Pause / stop interaction |
| Closed Fist | Activate selected control |
| Pinch | Select / click |
| Thumbs Up | Confirm |
| Thumbs Down | Cancel |
| Peace Sign | Switch mode |
| OK Sign | Activate action |
| Pointing | Navigate / select |
| Rock Sign | Custom shortcut |
| Swipe Left | Previous / move left |
| Swipe Right | Next / move right |
| Two-Hand Spread | Expand / zoom |
| Two-Hand Pause | Pause interaction |

### 4. Air Drawing Studio

Turn your index fingertip into a virtual drawing tool.

- Real-time fingertip tracking.
- Smooth drawing trajectories.
- Draw and navigation modes.
- Adjustable brush size.
- Multiple brush colors.
- Eraser functionality.
- Undo and redo.
- Clear canvas.
- Export artwork as PNG.
- Optional geometric shape replacement.

**Automatic shape recognition:**

1. Straight Line
2. Circle
3. Oval
4. Triangle
5. Square
6. Rectangle
7. Pentagon
8. Hexagon
9. Star
10. Heart
11. Arrow
12. Spiral

**How it works:**

1. Detect the index fingertip.
2. Capture its trajectory.
3. Smooth the movement.
4. Extract geometric features.
5. Classify the drawing.
6. Display the recognized shape.
7. Optionally replace it with clean geometry.

### 5. Gesture-Controlled YouTube Workspace

Control an integrated YouTube workspace without touching the keyboard or mouse.

- Gesture-based play and pause.
- Video navigation.
- Scroll through the workspace.
- Navigate video queues.
- Select supported controls.
- Gesture debouncing to prevent accidental repeated actions.
- Emergency Stop to immediately disable gesture controls.

### 6. Hand-Controlled Google Search

A virtual keyboard that allows users to enter search queries using hand movements.

- On-screen A–Z keyboard.
- Number keys (0–9).
- Space, Backspace, and Enter.
- Index-finger pointing for key selection.
- Pinch stabilization for selection.
- Live text preview.
- Explicit confirmation before opening Google Search.

---

## 🧠 How VISIONX AI Works

The application follows a real-time visual processing pipeline.

```mermaid
flowchart TD
    A["📷 Webcam Activation"] --> B["🎞️ Live Video Frames"]
    B --> C["🧠 AI Processing Engine"]

    C --> D["Facial Analysis"]
    C --> E["Object Detection"]
    C --> F["Hand Tracking"]

    D --> G["Facial Landmarks & Expression Cues"]
    E --> H["Object Classes & Track IDs"]
    F --> I["Gesture Classification"]

    I --> J["Smart Gesture Control Engine"]
    J --> K["Air Drawing Studio"]
    J --> L["YouTube Workspace"]
    J --> M["Virtual Keyboard"]

    G --> N["📊 Interactive Dashboard"]
    H --> N
    I --> N
    K --> N
    L --> N
    M --> N

    style A fill:#2563eb,color:#fff
    style C fill:#7c3aed,color:#fff
    style J fill:#0f766e,color:#fff
    style N fill:#15803d,color:#fff
```

---

## 🏗️ System Architecture

VISIONX AI uses a modular architecture to keep computer vision processing, gesture interpretation, and user interactions independent.

```mermaid
flowchart TB
    subgraph INPUT["INPUT LAYER"]
        CAM["Webcam Stream"]
        USER["User Interaction"]
    end

    subgraph VISION["COMPUTER VISION LAYER"]
        FACE["Face Landmarker"]
        OBJECT["COCO-SSD Detector"]
        HAND["Hand Landmarker"]
    end

    subgraph INTELLIGENCE["INTELLIGENCE LAYER"]
        FEATURES["Feature Extraction"]
        TRACK["Object Tracking"]
        CLASSIFY["Gesture Classification"]
        SHAPE["Shape Recognition"]
    end

    subgraph CONTROL["INTERACTION LAYER"]
        ENGINE["Smart Gesture Engine"]
        DRAW["Air Drawing"]
        YOUTUBE["YouTube Controls"]
        KEYBOARD["Virtual Keyboard"]
    end

    subgraph OUTPUT["PRESENTATION LAYER"]
        DASH["Interactive Dashboard"]
        METRICS["Live Metrics"]
        VISUAL["Visual Overlays"]
    end

    CAM --> FACE
    CAM --> OBJECT
    CAM --> HAND

    FACE --> FEATURES
    OBJECT --> TRACK
    HAND --> FEATURES

    FEATURES --> CLASSIFY
    FEATURES --> SHAPE

    CLASSIFY --> ENGINE
    SHAPE --> DRAW
    ENGINE --> DRAW
    ENGINE --> YOUTUBE
    ENGINE --> KEYBOARD

    DRAW --> DASH
    YOUTUBE --> DASH
    KEYBOARD --> DASH
    TRACK --> METRICS
    FEATURES --> VISUAL
    DASH --> VISUAL
```

---

## ✋ Smart Gesture Control Flow

The gesture engine prevents multiple actions from triggering simultaneously.

```mermaid
flowchart TD
    A["Hand Landmarks Detected"] --> B["Extract Hand Features"]
    B --> C["Classify Gesture"]
    C --> D{"Gesture Stable?"}

    D -->|No| E["Continue Tracking"]
    E --> B

    D -->|Yes| F{"Emergency Stop Active?"}

    F -->|Yes| G["Disable Gesture Actions"]
    F -->|No| H{"Current Interaction Mode"}

    H -->|Drawing| I["Draw / Erase / Undo"]
    H -->|YouTube| J["Play / Pause / Scroll"]
    H -->|Search| K["Select Virtual Key"]
    H -->|Navigation| L["Switch Workspace"]

    I --> M["Apply Debounce & Cooldown"]
    J --> M
    K --> M
    L --> M

    M --> N["Execute Approved Action"]
    N --> O["Update Dashboard"]
```

---

## 🎨 Air Drawing Recognition Pipeline

```mermaid
flowchart TD
    A["Index Finger Detection"] --> B["Capture Fingertip Coordinates"]
    B --> C["Trajectory Smoothing"]
    C --> D["Build Drawing Path"]
    D --> E["Extract Geometric Features"]
    E --> F["Shape Classification"]

    F --> G{"Recognized Shape?"}
    G -->|Yes| H["Display Shape Name"]
    G -->|No| I["Continue Drawing"]

    H --> J{"Clean Geometry Enabled?"}
    J -->|Yes| K["Replace With Geometric Shape"]
    J -->|No| L["Keep Original Drawing"]

    K --> M["Canvas Output"]
    L --> M
    I --> B
```

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Language | JavaScript / TypeScript |
| Frontend | HTML5, CSS3, JavaScript |
| Computer Vision | MediaPipe |
| Face Analysis | MediaPipe Face Landmarker |
| Hand Tracking | MediaPipe Hand Landmarker |
| Object Detection | TensorFlow.js, COCO-SSD |
| ML Concepts | Feature Engineering, Classification, Tracking |
| Drawing | HTML5 Canvas API |
| Visualization | Canvas, SVG, CSS |
| Browser Integration | Browser APIs, YouTube Embedded Player |
| Build Tool | Vite / npm |

---

## 🔐 Privacy & Security

VISIONX AI is designed with a privacy-first approach.

- Camera access requires explicit user permission and activation.
- Live video processing runs locally in the browser.
- Camera frames are not recorded or uploaded to external servers by the application.
- No biometric identity database or face-identification feature is included in the initial version.
- No facial images are stored by default.
- Gesture actions are restricted to supported application workspaces.
- Google Search requires explicit confirmation before opening a query.
- Emergency Stop disables gesture-based actions.

**Execution boundary:** A hosted browser application cannot directly control the visitor's entire operating system. VISIONX AI controls its own interface and supported embedded browser workspaces; it does not claim unrestricted desktop mouse or keyboard automation.

---

## ⚙️ Installation & Setup

### Prerequisites

- Node.js (LTS recommended)
- npm
- Modern Chromium-based browser
- Webcam
- Internet connection for initial dependency and model loading

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/VISIONX-AI.git
```

### 2. Navigate to the Project

```bash
cd VISIONX-AI
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

### 5. Open the Application

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

Allow camera access when prompted.

> Camera access generally requires a secure context: localhost during development or HTTPS when deployed.

---

## 📁 Suggested Project Structure

```text
VISIONX-AI/
│
├── public/
│   ├── models/
│   ├── icons/
│   └── assets/
│
├── src/
│   ├── components/
│   │   ├── Dashboard/
│   │   ├── Camera/
│   │   ├── FacialAnalysis/
│   │   ├── ObjectDetection/
│   │   ├── HandTracking/
│   │   ├── GestureControls/
│   │   ├── AirDrawing/
│   │   ├── YouTubeWorkspace/
│   │   └── VirtualKeyboard/
│   │
│   ├── core/
│   │   ├── CameraManager.js
│   │   ├── VisionEngine.js
│   │   ├── GestureEngine.js
│   │   └── PerformanceMonitor.js
│   │
│   ├── services/
│   │   ├── FaceService.js
│   │   ├── ObjectService.js
│   │   ├── HandService.js
│   │   └── ShapeRecognition.js
│   │
│   ├── utils/
│   │   ├── geometry.js
│   │   ├── smoothing.js
│   │   └── tracking.js
│   │
│   ├── styles/
│   ├── App.js
│   └── main.js
│
├── tests/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── LICENSE
```

*The actual structure may evolve as the project is implemented.*

---

## 📊 Dashboard Experience

The dashboard brings every module together into one visual interface.

| Dashboard Section | Information |
|---|---|
| Camera Monitor | Live webcam feed |
| Facial Analytics | Landmarks, blink count, head pose |
| Object Intelligence | Detected objects, confidence, Track IDs |
| Hand Analytics | Hand landmarks and recognized gestures |
| Drawing Studio | Live drawing canvas and shape labels |
| Interaction Panel | Active mode and gesture status |
| Performance Monitor | FPS, inference time, processing status |
| Privacy Controls | Camera activation and stop controls |

---

## ⚡ Performance & Optimization

VISIONX AI is designed to support real-time browser inference.

Potential optimizations include:

- Adjustable camera resolution.
- Frame skipping when processing is overloaded.
- Independent inference intervals for each model.
- WebGL and WebAssembly acceleration where supported.
- Efficient canvas rendering.
- Object tracking between detector runs.
- Landmark smoothing to reduce jitter.
- Gesture stability windows and cooldowns.
- Graceful fallback when a model or device is unavailable.

Performance depends on the browser, hardware, camera resolution, and selected model.

---

## 🗺️ Development Roadmap

```mermaid
flowchart TD
    A["Phase 1: Project Foundation"] --> B["Phase 2: Facial Analysis"]
    B --> C["Phase 3: Object Detection"]
    C --> D["Phase 4: Hand Tracking"]
    D --> E["Phase 5: Gesture Recognition"]
    E --> F["Phase 6: Air Drawing"]
    F --> G["Phase 7: Browser Workspaces"]
    G --> H["Phase 8: Dashboard Integration"]
    H --> I["Phase 9: Testing & Optimization"]
    I --> J["Phase 10: Deployment & Showcase"]

    style A fill:#2563eb,color:#fff
    style J fill:#15803d,color:#fff
```

### Planned Enhancements

- Custom-trained dynamic gesture classifier.
- Advanced shape recognition using machine learning.
- Improved multi-object tracking.
- Configurable gesture profiles.
- Multi-language voice commands.
- Additional interactive browser experiences.
- Better performance on low-powered devices.

---

## 🎯 Project Objectives

VISIONX AI explores how multiple computer vision and machine learning capabilities can work together in a single interactive application.

The project demonstrates practical implementation of:

- Real-time computer vision.
- Facial landmark analysis.
- Object detection and tracking.
- Hand landmark detection.
- Gesture classification.
- Geometric feature extraction.
- Human-computer interaction.
- Browser-based AI inference.
- Interactive data visualization.

---

## 👩‍💻 Author

**Mansi Kushwaha**

AI/ML Engineer | Data Scientist | Computer Vision & Data Analytics Enthusiast

Building practical, interactive AI experiences through computer vision, machine learning, and intelligent systems.

---

## ⭐ Support the Project

If you find VISIONX AI interesting:

- Give the repository a ⭐ Star.
- Fork the project.
- Explore the implementation.
- Share suggestions and improvements.
- Contribute to future enhancements.

**VISIONX AI — See. Understand. Interact. Create.**

*Bringing computer vision beyond detection and into interaction.*

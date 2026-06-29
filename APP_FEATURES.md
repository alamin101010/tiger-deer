# Complete Step-by-Step Feature Guide for Kinematics Interception Simulator

This application is an interactive **Kinematics Interception Simulator** designed according to the Bangladesh NCTB SSC Physics curriculum standards (the classic **"Tiger & Deer"** motion problem). It allows students and educators to visually simulate, mathematically derive, and dynamically analyze relative motion and interception physics in real-time.

---

## 🏷️ Suitable Names (For All Audiences)
- **The Classic/Descriptive**: Tiger vs. Deer: Physics Simulator
- **Action-Oriented**: The Great Chase: SSC Kinematics
- **Playful & Engaging**: Catch Me If You Can: Motion Physics
- **Simple Bengali (বাংলা)**: বাঘ ও হরিণের দৌড়: গতির সিমুলেটর
- **NCTB Focused**: SSC Physics: Tiger-Deer Problem Solver

---

## 🌐 SEO Meta Details (Web Implementation)
- **Option 1 (SSC / NCTB Focused)**:
  - **Meta Title**: `Tiger vs. Deer Physics Simulator | SSC Kinematics`
  - **Meta Description**: `Master the classic Tiger and Deer motion problem! Adjust speed and acceleration to see real-time graphs, live animations, and step-by-step mathematical solutions.`
- **Option 2 (Bilingual / Broad Appeal)**:
  - **Meta Title**: `বাঘ ও হরিণের গাণিতিক সমস্যা | Motion Physics Simulator`
  - **Meta Description**: `NCTB গতিবিদ্যার বাঘ-হরিণ ধরা-ধরা ইন্টারঅ্যাক্টিভ সিমুলেটর। ধাপে ধাপে সমীকরণ, গ্রাফ ও এনিমেশন দেখে শিখো।`

---

## ⏱️ Estimated Completion Time Metadata
- **English**: Estimated Completion Time: ~5 Minutes
- **Bengali**: সিমুলেশন ও সমাধানের সময়: ৫ মিনিট

---

## 🏗️ Tech Stack & Architecture Overview
- **Core Framework**: React (TypeScript), Vite.
- **Styling & System**: Tailwind CSS, 10 Minute School Unified Design System (Brand Red `#E8001D`, Action Green `#1CAB55`, sleek modern typography).
- **Animation**: `framer-motion` (`useAnimationFrame` for synchronized 60fps physics rendering).
- **Visualization**: `recharts` for kinematic position-time graphs.
- **Math Rendering**: KaTeX (`react-katex`) for rendering equations cleanly.
- **Internationalization**: `i18next` with custom Bengali number formatting tools.

---

## 🔍 Step-by-Step Feature Walkthrough

### Step 1: Header & Bilingual Localization System
- **Location**: src/pages/Home.tsx, src/components/LanguageToggle.tsx, src/components/DocumentMeta.tsx
- **Features**:
  - **Language Toggle**: Switch seamlessly between **English** and **Bangla (বাংলা)**.
  - **Localized Number Formatting**: All numeric values, sliders, and graph coordinates automatically switch between English and Bengali numerals (e.g., `350 m` ↔ `৩৫০ মি.`) using src/lib/format.ts.
  - **Entity & Time Badges**: Visual indicators color-coding the Tiger (Red), Deer (Green), and Estimated Completion Time (~5 Mins / ৫ মিনিট).

---

### Step 2: Parameter Adjustment Panel (Controls)
- **Location**: src/pages/Home.tsx
- **Features**:
  - **Initial Distance (s₀)**: Adjust the starting gap between the tiger and deer (0m to 500m).
  - **Deer Velocity (v)**: Set the constant velocity of the fleeing deer (5 m/s to 100 m/s).
  - **Tiger Acceleration (a)**: Set the uniform acceleration of the chasing tiger (0.5 m/s² to 10 m/s²).
  - **Reaction Delay (τ)**: Introduce a real-world reaction delay (0s to 5s) before the tiger starts accelerating.
  - **Stamina Limit Toggle & Slider**: Enable realistic biological limits for maximum sprint duration (5s to 60s).

---

### Step 3: Real-Time 2D Visual Simulation Engine
- **Location**: src/pages/Home.tsx
- **Features**:
  - **Responsive Pixel Scaling**: Maps real-world physics distances (meters) to dynamic screen pixels based on container width.
  - **Animated Sprites & Particles**: Uses animated GIF sprites for the tiger and deer, complete with ground dust clouds rendered dynamically while in motion.
  - **Elapsed Time Overlay**: Live digital timer displaying simulation progress in seconds (`0.00s`).
  - **Status Banners**: Dynamic pop-ups announcing **"Caught!"** (Success) or **"Escaped!"** (Stamina limit reached or mathematically uncatchable).
  - **Simulation Controls**: Play, Pause, and Reset controls synchronized with frame loops.

---

### Step 4: Live Kinematic Report Card
- **Location**: src/pages/Home.tsx
- **Features**:
  - **Initial Gap & Velocities Summary**: Instant summary of inputs.
  - **Live Interception Analytics**: Calculates and displays exact interception time (t_catch) and total distance covered (s_catch).
  - **Outcome Badge**: Highlights final status in green or red cards once the analysis finishes.

---

### Step 5: Position vs. Time Graph (s-t Graph)
- **Location**: src/pages/Home.tsx
- **Features**:
  - **Dual Curve Plotting**: Plots the linear distance curve of the deer (s_deer = s₀ + vt) alongside the quadratic parabolic curve of the tiger (s_tiger = 0.5 * a * t²).
  - **Intercept Reference Line**: Displays a dashed vertical reference line marking the exact time coordinates where the curves intersect.

---

### Step 6: Step-by-Step Mathematical Solver (KaTeX)
- **Location**: src/pages/Home.tsx
- **Features**:
  - **Dynamic Problem Statement**: Formulates a formal word problem matching textbook questions with current user parameters.
  - **Algebraic Derivation**: Walks students step-by-step through setting up equations for both entities:
    s_deer = v * t
    s_tiger = 0.5 * a * t²
  - **Quadratic Equation Formulation**:
    0.5 * a * t² - v * t - s₀ = 0
  - **Discriminant Calculation (D = B² - 4AC)**: Calculates discriminant D = v² + 2as₀. Explains whether real positive roots exist (D >= 0).
  - **Stamina Verification**: Explains whether the quadratic solution t_catch falls within the tiger's stamina capacity.

---

## 📐 Under the Hood: Core Kinematics Formulas

Deer Position: s_deer(t) = s₀ + v * t
Tiger Position: s_tiger(t) = 0.5 * a * (t - τ)²  (for t >= τ)
Quadratic Root: t_catch = (v + sqrt(v² + 2a(s₀ + vτ))) / a + τ

# TODO - Logo Not Centered in Generated QR Fix

## Task
Fix the bug where logo doesn't appear in the generated QR code and ensure it appears centered.

## Steps:
- [x] Analyze the codebase to understand logo drawing logic
- [x] Fix the `drawLogoOnCanvas` function in app.js
- [x] Test the QR generation with logo

## Issue Fixed
The `drawLogoOnCanvas` function in app.js has been updated with:
1. Used Math.floor() for exact pixel positioning to center the logo
2. Added a white background box behind the logo for better visibility
3. Ensured proper aspect ratio is maintained

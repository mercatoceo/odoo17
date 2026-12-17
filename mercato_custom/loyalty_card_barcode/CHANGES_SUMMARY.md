# Loyalty Card Barcode Module - Change Points Button Update

## Summary
Added a new "Change Points" button to control when the Points to Use popup appears instead of showing it automatically when a loyalty card is scanned.

## Changes Made

### 1. Product Screen JavaScript (`product_screen.js`)
- Added `showPointsToUse` state variable to control popup visibility
- Created `onChangePoints()` method to handle the new button click
- Modified `applyLoyaltyCard()` to NOT show the popup automatically
- Updated success notification to inform users about the Change Points button

### 2. Product Screen XML (`product_screen.xml`)
- Added "Change Points" button between Search and Clear buttons
- Button is disabled when no loyalty card is scanned
- Uses info color (cyan) with edit icon for visual distinction

### 3. Points to Use Component (`points_to_use.js`)
- Modified `updateState()` to check both `loyaltyCardScanned` AND `showPointsPopup` flags
- Updated `onClose()` to properly reset the popup visibility state
- Modified interval check to support manual popup control

### 4. Order Model (`order.js`)
- Added `showPointsPopup` property to track popup visibility
- Updated `clearLoyaltyCard()` to reset the popup flag

### 5. Product Screen CSS (`product_screen.css`)
- Added special styles for the Change Points button
- Added subtle pulse animation when button is enabled
- Added hover effects and disabled state styling
- Button changes from gray (disabled) to cyan (enabled) when card is scanned

## User Flow
1. User scans loyalty card barcode
2. System shows success message with available points
3. "Change Points" button becomes enabled (cyan color with pulse effect)
4. User clicks "Change Points" button
5. Points to Use popup appears
6. User can enter points, apply them, or close the popup
7. Popup can be toggled on/off with the Change Points button

## Benefits
- Better UX: Users have control over when to see the points popup
- Less intrusive: Popup doesn't automatically cover the screen
- Clear workflow: Button clearly indicates the action available
- Visual feedback: Button animation draws attention when points are available

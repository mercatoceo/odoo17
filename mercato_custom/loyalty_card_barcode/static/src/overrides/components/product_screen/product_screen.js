/** @odoo-module **/

import { ProductScreen } from "@point_of_sale/app/screens/product_screen/product_screen";
import { patch } from "@web/core/utils/patch";
import { useState, useRef, onMounted } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { PointsToUse } from "../points_to_use/points_to_use";
import { registry } from "@web/core/registry";

// Register PointsToUse component globally
if (!ProductScreen.components) {
    ProductScreen.components = {};
}
ProductScreen.components.PointsToUse = PointsToUse;

console.log("LoyaltyCardBarcode: PointsToUse component registered:", ProductScreen.components.PointsToUse);

patch(ProductScreen.prototype, {
    setup() {
        super.setup(...arguments);
        console.log("LoyaltyCardBarcode: Initializing ProductScreen patch");
        
        this.orm = useService("orm");
        this.notification = useService("notification");
        this.popup = useService("popup");
        
        // Add reference to input field
        this.loyaltyBarcodeInput = useRef("loyaltyBarcodeInput");
        
        // Add state for barcode search
        this.state = useState({
            ...this.state,
            barcodeStatus: null, // 'success', 'error', 'searching'
            barcodeMessage: '',
            loyaltyCardInfo: null,
            lastScannedBarcode: '',
            showPointsToUse: false, // Control Points to Use visibility
        });
        
        // Setup barcode scanner listener
        onMounted(() => {
            this.setupBarcodeScanner();
            console.log("LoyaltyCardBarcode: Barcode scanner listener setup complete");
        });
        
        // Buffer for barcode scanner input
        this.barcodeBuffer = '';
        this.barcodeTimer = null;
    },
    
    setupBarcodeScanner() {
        console.log("LoyaltyCardBarcode: Setting up barcode scanner listener");
        
        // Store the bound function reference for later removal
        this.barcodeInputHandler = this.handleGlobalBarcodeInput.bind(this);
        
        // Listen for barcode scanner input (typically comes as rapid keystrokes ending with Enter)
        document.addEventListener('keypress', this.barcodeInputHandler);
    },
    
    handleGlobalBarcodeInput(event) {
        // Check if input is not focused on any text field
        if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
            return;
        }
        
        // Clear previous timer
        if (this.barcodeTimer) {
            clearTimeout(this.barcodeTimer);
        }
        
        // Add character to buffer
        if (event.key === 'Enter') {
            // Process the barcode
            if (this.barcodeBuffer.length > 0) {
                console.log("LoyaltyCardBarcode: Scanner detected barcode:", this.barcodeBuffer);
                this.processBarcode(this.barcodeBuffer);
                this.barcodeBuffer = '';
            }
        } else {
            this.barcodeBuffer += event.key;
            
            // Set timer to clear buffer after 100ms of inactivity
            this.barcodeTimer = setTimeout(() => {
                this.barcodeBuffer = '';
            }, 100);
        }
    },
    
    async onBarcodeInput(event) {
        // Handle Enter key in input field
        if (event.key === 'Enter') {
            console.log("LoyaltyCardBarcode: Enter key pressed in input field");
            const barcode = event.target.value.trim();
            if (barcode) {
                await this.processBarcode(barcode);
            }
        }
    },
    
    async onSearchBarcode() {
        console.log("LoyaltyCardBarcode: Search button clicked");
        const input = this.loyaltyBarcodeInput.el;
        const barcode = input?.value?.trim();
        
        if (!barcode) {
            this.notification.add("Please enter a barcode", {
                type: "warning",
                sticky: false,
            });
            return;
        }
        
        // Check if it's the same barcode that's already loaded
        const order = this.pos.get_order();
        if (order && order.loyaltyCardBarcode === barcode && order.loyaltyCardScanned) {
            // Same card already loaded, just show/toggle the popup
            if (order.availablePoints > 0) {
                console.log("LoyaltyCardBarcode: Same card, toggling popup");
                order.showPointsPopup = !order.showPointsPopup;
                this.state.showPointsToUse = order.showPointsPopup;
                this.render(true);
                
                if (order.showPointsPopup) {
                    this.notification.add("Points window opened", {
                        type: "info",
                        sticky: false,
                    });
                }
            } else {
                this.notification.add("This card has no points available", {
                    type: "info",
                    sticky: false,
                });
            }
            return;
        }
        
        // Process new barcode
        await this.processBarcode(barcode);
    },
    
    onClearBarcode() {
        console.log("LoyaltyCardBarcode: Clear button clicked");
        const input = this.loyaltyBarcodeInput.el;
        if (input) {
            input.value = '';
        }
        
        this.state.barcodeStatus = null;
        this.state.barcodeMessage = '';
        this.state.loyaltyCardInfo = null;
        this.state.lastScannedBarcode = '';
        this.state.showPointsToUse = false; // Hide points popup
        
        // Remove body class to hide points
        document.body.classList.remove('loyalty-card-scanned');
        
        // Clear loyalty card from order
        const order = this.pos.get_order();
        if (order) {
            order.loyaltyCardScanned = false;
            order.loyaltyCardBarcode = null;
            // Clear coupons
            if (order.coupons) {
                Object.keys(order.coupons).forEach(key => {
                    if (order.coupons[key].barcode) {
                        delete order.coupons[key];
                    }
                });
            }
            // Force update
            this.render(true);
        }
    },
    
    onChangePoints() {
        console.log("LoyaltyCardBarcode: Change Points button clicked");
        
        const order = this.pos.get_order();
        
        // Check if loyalty card has been scanned
        if (!order || !order.loyaltyCardScanned) {
            console.log("LoyaltyCardBarcode: No loyalty card scanned");
            this.notification.add("Please scan a loyalty card first", {
                type: "warning",
                sticky: false,
            });
            return;
        }
        
        // Check if points are available
        if (!order.availablePoints || order.availablePoints <= 0) {
            console.log("LoyaltyCardBarcode: No points available");
            this.notification.add("No points available on this card", {
                type: "info",
                sticky: false,
            });
            return;
        }
        
        // Toggle the Points to Use popup visibility
        this.state.showPointsToUse = !this.state.showPointsToUse;
        
        console.log("LoyaltyCardBarcode: Points popup visibility:", this.state.showPointsToUse);
        
        // Update order state to trigger component visibility
        if (this.state.showPointsToUse) {
            order.showPointsPopup = true;
            // Force component update
            this.render(true);
        } else {
            order.showPointsPopup = false;
        }
    },
    
    async processBarcode(barcode) {
        console.log("LoyaltyCardBarcode: Processing barcode:", barcode);
        
        // Prevent processing the same barcode multiple times
        if (barcode === this.state.lastScannedBarcode && this.state.barcodeStatus === 'success') {
            console.log("LoyaltyCardBarcode: Same barcode already processed");
            return;
        }
        
        // Update UI to show searching status
        this.state.barcodeStatus = 'searching';
        this.state.barcodeMessage = '';
        this.state.loyaltyCardInfo = null;
        
        try {
            // Search for loyalty card by barcode
            console.log("LoyaltyCardBarcode: Calling search_by_barcode RPC");
            const result = await this.orm.call(
                "loyalty.card",
                "search_by_barcode",
                [barcode]
            );
            
            console.log("LoyaltyCardBarcode: Search result:", result);
            
            if (result.success) {
                // Card found
                this.state.barcodeStatus = 'success';
                this.state.loyaltyCardInfo = result;
                this.state.lastScannedBarcode = barcode;
                
                // Add body class to show points
                document.body.classList.add('loyalty-card-scanned');
                
                // Update the input field with the barcode
                const input = this.loyaltyBarcodeInput.el;
                if (input) {
                    input.value = barcode;
                }
                
                // Apply the loyalty card to the current order
                await this.applyLoyaltyCard(result);
                
                // Show points popup automatically if points are available
                if (result.points > 0) {
                    const order = this.pos.get_order();
                    if (order) {
                        console.log("LoyaltyCardBarcode: Auto-showing points popup");
                        order.showPointsPopup = true;
                        this.state.showPointsToUse = true;
                    }
                }
                
                // Show success notification with points info
                const message = result.points > 0 
                    ? `Loyalty card applied: ${result.partner_name || 'Guest'} - ${result.points} points available.`
                    : `Loyalty card applied: ${result.partner_name || 'Guest'} - No points available.`;
                    
                this.notification.add(message, {
                    type: "success",
                    sticky: false,
                });
                
                console.log("LoyaltyCardBarcode: Card successfully applied");
            } else {
                // Card not found
                this.state.barcodeStatus = 'error';
                this.state.barcodeMessage = result.message || 'Card not found';
                
                // Remove body class to hide points
                document.body.classList.remove('loyalty-card-scanned');
                
                console.log("LoyaltyCardBarcode: Card not found");
                
                // Show error notification
                this.notification.add(this.state.barcodeMessage, {
                    type: "danger",
                    sticky: false,
                });
            }
        } catch (error) {
            console.error("LoyaltyCardBarcode: Error searching for card:", error);
            
            this.state.barcodeStatus = 'error';
            this.state.barcodeMessage = 'Error searching for card. Please try again.';
            
            // Remove body class to hide points
            document.body.classList.remove('loyalty-card-scanned');
            
            // Show error notification
            this.notification.add("Error searching for loyalty card", {
                type: "danger",
                sticky: false,
            });
        }
    },
    
    async applyLoyaltyCard(cardInfo) {
        console.log("LoyaltyCardBarcode: Applying loyalty card to order", cardInfo);
        
        const order = this.pos.get_order();
        
        if (!order) {
            console.error("LoyaltyCardBarcode: No active order");
            return;
        }
        
        // Mark that a loyalty card has been scanned
        console.log("LoyaltyCardBarcode: Before setting order properties");
        console.log("LoyaltyCardBarcode: cardInfo.points:", cardInfo.points);
        console.log("LoyaltyCardBarcode: cardInfo:", cardInfo);
        
        order.loyaltyCardScanned = true;
        order.loyaltyCardBarcode = cardInfo.barcode;
        order.loyaltyCardData = cardInfo;
        order.availablePoints = cardInfo.points || 0;
        order.showPointsPopup = false; // Don't show popup automatically
        
        console.log("LoyaltyCardBarcode: After setting order properties");
        console.log("LoyaltyCardBarcode: order.availablePoints:", order.availablePoints);
        console.log("LoyaltyCardBarcode: order.loyaltyCardData:", order.loyaltyCardData);
        
        // Set the partner if available
        if (cardInfo.partner_id) {
            console.log("LoyaltyCardBarcode: Setting partner:", cardInfo.partner_id);
            const partner = this.pos.db.get_partner_by_id(cardInfo.partner_id);
            if (partner) {
                order.set_partner(partner);
            } else {
                // Load partner if not in local database
                console.log("LoyaltyCardBarcode: Loading partner from server");
                try {
                    const partners = await this.orm.call(
                        "res.partner",
                        "search_read",
                        [[["id", "=", cardInfo.partner_id]], ["name", "email", "phone", "mobile"]]
                    );
                    if (partners.length > 0) {
                        this.pos.db.add_partners(partners);
                        order.set_partner(partners[0]);
                    }
                } catch (error) {
                    console.error("LoyaltyCardBarcode: Error loading partner:", error);
                }
            }
        }
        
        // Apply the loyalty program
        if (cardInfo.program_id) {
            console.log("LoyaltyCardBarcode: Applying program:", cardInfo.program_id);
            
            // Find the program in POS
            const programs = this.pos.programs || [];
            const program = programs.find(p => p.id === cardInfo.program_id);
            
            if (program) {
                // Apply coupon/loyalty card to order
                const couponData = {
                    id: cardInfo.card_id,
                    code: cardInfo.code,
                    program_id: cardInfo.program_id,
                    partner_id: cardInfo.partner_id,
                    points: cardInfo.points,
                    barcode: cardInfo.barcode,
                };
                
                console.log("LoyaltyCardBarcode: Setting coupon data:", couponData);
                
                // This will trigger the loyalty system to recalculate points and rewards
                order.coupons = order.coupons || {};
                order.coupons[cardInfo.card_id] = couponData;
                
                // Force a re-render of the order widget
                this.render(true);
                
                // Show loyalty points immediately
                setTimeout(() => {
                    document.body.classList.add('loyalty-card-scanned');
                    const loyaltySection = document.querySelector('.loyalty-points-title');
                    if (loyaltySection) {
                        loyaltySection.parentElement.style.display = 'flex';
                    }
                }, 100);
                
                console.log("LoyaltyCardBarcode: Order updated with loyalty card");
            } else {
                console.warn("LoyaltyCardBarcode: Program not found in POS:", cardInfo.program_id);
            }
        }
    },
    
    destroy() {
        // Clean up event listeners
        if (this.barcodeInputHandler) {
            document.removeEventListener('keypress', this.barcodeInputHandler);
        }
        
        // Remove body class
        document.body.classList.remove('loyalty-card-scanned');
        
        if (this.barcodeTimer) {
            clearTimeout(this.barcodeTimer);
        }
        
        super.destroy(...arguments);
    }
});

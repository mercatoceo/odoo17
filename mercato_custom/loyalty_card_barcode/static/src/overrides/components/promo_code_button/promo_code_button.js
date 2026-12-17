/** @odoo-module **/

import { PromoCodeButton } from "@pos_loyalty/app/control_buttons/promo_code_button/promo_code_button";
import { patch } from "@web/core/utils/patch";

patch(PromoCodeButton.prototype, {
    setup() {
        super.setup(...arguments);
        console.log("LoyaltyCardBarcode: PromoCodeButton patch initialized");
    },
    
    /**
     * Override click to check if loyalty card is scanned first
     */
    async click() {
        const order = this.pos.get_order();
        
        // Check if loyalty card barcode has been scanned
        if (!order || !order.loyaltyCardScanned) {
            console.log("LoyaltyCardBarcode: Cannot enter promo code - no loyalty card scanned");
            this.pos.env.services.notification.add(
                "Please scan a loyalty card first",
                {
                    type: "warning",
                    sticky: false,
                }
            );
            return;
        }
        
        // Call the original click method
        return super.click(...arguments);
    },
    
    /**
     * Check if button should be visible
     */
    get isVisible() {
        const order = this.pos.get_order();
        return order && order.loyaltyCardScanned;
    }
});

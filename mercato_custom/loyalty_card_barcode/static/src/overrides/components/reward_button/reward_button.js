/** @odoo-module **/

import { RewardButton } from "@pos_loyalty/app/control_buttons/reward_button/reward_button";
import { patch } from "@web/core/utils/patch";

patch(RewardButton.prototype, {
    setup() {
        super.setup(...arguments);
        console.log("LoyaltyCardBarcode: RewardButton patch initialized");
    },
    
    /**
     * Override the hasClaimableRewards method to check if barcode is scanned
     */
    hasClaimableRewards() {
        const order = this.pos.get_order();
        
        // Check if loyalty card barcode has been scanned
        if (!order || !order.loyaltyCardScanned) {
            console.log("LoyaltyCardBarcode: No loyalty card scanned - hiding reward button");
            return false;
        }
        
        // Call the original method if card is scanned
        const result = super.hasClaimableRewards(...arguments);
        console.log("LoyaltyCardBarcode: Reward button claimable:", result);
        return result;
    },
    
    /**
     * Override the click method to check for barcode first
     */
    click() {
        const order = this.pos.get_order();
        
        // Check if loyalty card barcode has been scanned
        if (!order || !order.loyaltyCardScanned) {
            console.log("LoyaltyCardBarcode: Cannot claim rewards - no loyalty card scanned");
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
    },
    
    /**
     * Check if button should be disabled
     */
    get isDisabled() {
        const order = this.pos.get_order();
        if (!order || !order.loyaltyCardScanned) {
            return true;
        }
        return !this.hasClaimableRewards();
    }
});

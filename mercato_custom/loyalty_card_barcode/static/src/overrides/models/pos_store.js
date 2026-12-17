/** @odoo-module **/

import { PosStore } from "@point_of_sale/app/store/pos_store";
import { patch } from "@web/core/utils/patch";

patch(PosStore.prototype, {
    async setup() {
        await super.setup(...arguments);
        console.log("LoyaltyCardBarcode: PosStore setup - initializing barcode support");
        console.log("LoyaltyCardBarcode: Available programs:", this.programs);
        
        // Add custom method for searching loyalty cards by barcode
        this.searchLoyaltyCardByBarcode = this.searchLoyaltyCardByBarcode.bind(this);
    },
    
    /**
     * Search for loyalty card by barcode
     * @param {string} barcode - The barcode to search for
     * @returns {Promise<Object>} Result object with card information
     */
    async searchLoyaltyCardByBarcode(barcode) {
        console.log("LoyaltyCardBarcode: [START] Searching for card with barcode:", barcode);
        console.log("LoyaltyCardBarcode: Current order exists:", !!this.get_order());
        
        try {
            // Call backend method to search by barcode
            console.log("LoyaltyCardBarcode: Calling backend search_by_barcode RPC...");
            const result = await this.env.services.orm.call(
                "loyalty.card",
                "search_by_barcode",
                [barcode]
            );
            
            console.log("LoyaltyCardBarcode: Backend search result:", result);
            console.log("LoyaltyCardBarcode: Result success:", result.success);
            console.log("LoyaltyCardBarcode: Result card_id:", result.card_id);
            console.log("LoyaltyCardBarcode: Result points:", result.points);
            console.log("LoyaltyCardBarcode: Result program_id:", result.program_id);
            
            if (result.success && result.card_id) {
                // Check if we need to apply this card to current order
                const currentOrder = this.get_order();
                console.log("LoyaltyCardBarcode: Current order object:", currentOrder);
                
                if (currentOrder) {
                    // Store the loyalty card data in the order
                    console.log("LoyaltyCardBarcode: Setting order.loyaltyCardData with points:", result.points);
                    currentOrder.loyaltyCardData = result;
                    currentOrder.availablePoints = result.points || 0;
                    currentOrder.pointsToUse = 0; // Initialize points to use
                    currentOrder.loyaltyCardScanned = true;
                    currentOrder.loyaltyCardBarcode = result.barcode;
                    
                    console.log("LoyaltyCardBarcode: Order.availablePoints set to:", currentOrder.availablePoints);
                    console.log("LoyaltyCardBarcode: Order.loyaltyCardData:", currentOrder.loyaltyCardData);
                    
                    // Check if this card is already applied
                    const existingCoupon = currentOrder.coupons && 
                        Object.values(currentOrder.coupons).find(c => c.id === result.card_id);
                    
                    console.log("LoyaltyCardBarcode: Existing coupon found:", !!existingCoupon);
                    
                    if (!existingCoupon) {
                        console.log("LoyaltyCardBarcode: No existing coupon, applying card to order");
                        
                        // Apply the loyalty card
                        await this.applyLoyaltyCardToOrder(result);
                    } else {
                        console.log("LoyaltyCardBarcode: Card already applied to order");
                    }
                    
                    // Final check of order state
                    console.log("LoyaltyCardBarcode: Final order.availablePoints:", currentOrder.availablePoints);
                    console.log("LoyaltyCardBarcode: Final order.loyaltyCardScanned:", currentOrder.loyaltyCardScanned);
                } else {
                    console.error("LoyaltyCardBarcode: No current order available!");
                }
            } else {
                console.log("LoyaltyCardBarcode: Card not found or invalid result");
            }
            
            console.log("LoyaltyCardBarcode: [END] Returning result:", result);
            return result;
        } catch (error) {
            console.error("LoyaltyCardBarcode: Error searching for card:", error);
            console.error("LoyaltyCardBarcode: Error stack:", error.stack);
            return {
                success: false,
                message: "Error searching for loyalty card: " + error.message
            };
        }
    },
    
    /**
     * Apply loyalty card to current order
     * @param {Object} cardInfo - Card information from search
     */
    async applyLoyaltyCardToOrder(cardInfo) {
        console.log("LoyaltyCardBarcode: [START] Applying card to order");
        console.log("LoyaltyCardBarcode: Card info received:", cardInfo);
        console.log("LoyaltyCardBarcode: Card points:", cardInfo.points);
        
        const order = this.get_order();
        if (!order) {
            console.error("LoyaltyCardBarcode: No active order");
            return;
        }
        
        console.log("LoyaltyCardBarcode: Order before applying:", order);
        
        // Set partner if available
        if (cardInfo.partner_id) {
            console.log("LoyaltyCardBarcode: Setting partner ID:", cardInfo.partner_id);
            const partner = this.db.get_partner_by_id(cardInfo.partner_id);
            if (partner) {
                order.set_partner(partner);
                console.log("LoyaltyCardBarcode: Partner set successfully:", partner.name);
            } else {
                // Try to load partner from server
                console.log("LoyaltyCardBarcode: Partner not in cache, loading from server...");
                try {
                    const partners = await this.env.services.orm.searchRead(
                        "res.partner",
                        [["id", "=", cardInfo.partner_id]],
                        ["name", "email", "phone", "mobile", "street", "city", "country_id", "vat"]
                    );
                    
                    console.log("LoyaltyCardBarcode: Partners loaded:", partners);
                    
                    if (partners.length > 0) {
                        this.db.add_partners(partners);
                        order.set_partner(partners[0]);
                        console.log("LoyaltyCardBarcode: Partner loaded and set:", partners[0].name);
                    }
                } catch (error) {
                    console.error("LoyaltyCardBarcode: Error loading partner:", error);
                }
            }
        }
        
        // Find the loyalty program
        console.log("LoyaltyCardBarcode: Looking for program ID:", cardInfo.program_id);
        console.log("LoyaltyCardBarcode: Available programs:", this.programs);
        
        const program = this.programs.find(p => p.id === cardInfo.program_id);
        if (!program) {
            console.warn("LoyaltyCardBarcode: Program not found:", cardInfo.program_id);
            return;
        }
        
        console.log("LoyaltyCardBarcode: Found program:", program.name);
        console.log("LoyaltyCardBarcode: Program details:", program);
        
        // Create coupon object
        const coupon = {
            id: cardInfo.card_id,
            code: cardInfo.code,
            barcode: cardInfo.barcode,
            program_id: cardInfo.program_id,
            program_type: program.program_type,
            partner_id: cardInfo.partner_id,
            points: cardInfo.points || 0,
            balance: cardInfo.points || 0,
        };
        
        console.log("LoyaltyCardBarcode: Created coupon object:", coupon);
        
        // Apply coupon to order
        if (!order.coupons) {
            order.coupons = {};
            console.log("LoyaltyCardBarcode: Initialized order.coupons");
        }
        
        order.coupons[coupon.id] = coupon;
        console.log("LoyaltyCardBarcode: Coupon added to order.coupons");
        console.log("LoyaltyCardBarcode: Order coupons:", order.coupons);
        
        // Update order loyalty data again to ensure it's set
        order.loyaltyCardData = cardInfo;
        order.availablePoints = cardInfo.points || 0;
        console.log("LoyaltyCardBarcode: Re-confirmed order.availablePoints:", order.availablePoints);
        
        // Trigger loyalty computation
        if (order._updateRewards) {
            console.log("LoyaltyCardBarcode: Triggering rewards update");
            order._updateRewards();
        }
        
        // Trigger order update
        if (order.trigger) {
            console.log("LoyaltyCardBarcode: Triggering order change event");
            order.trigger('change');
        }
        
        console.log("LoyaltyCardBarcode: [END] Card successfully applied to order");
        console.log("LoyaltyCardBarcode: Final order state:", {
            availablePoints: order.availablePoints,
            loyaltyCardScanned: order.loyaltyCardScanned,
            loyaltyCardData: order.loyaltyCardData,
            coupons: order.coupons
        });
        
        // Show notification
        this.env.services.notification.add(
            `Loyalty card applied: ${cardInfo.partner_name || 'Guest'} - ${cardInfo.points} points`,
            {
                type: "success",
                sticky: false,
            }
        );
    },
    
    /**
     * Handle barcode scan event
     * Override to handle loyalty card barcodes
     */
    async scan_product(parsed_code) {
        console.log("LoyaltyCardBarcode: Intercepting barcode scan:", parsed_code);
        console.log("LoyaltyCardBarcode: Parsed code type:", typeof parsed_code);
        console.log("LoyaltyCardBarcode: Parsed code value:", parsed_code.code);
        
        // Check if this is a loyalty card barcode (starts with LC)
        if (parsed_code && typeof parsed_code.code === 'string' && parsed_code.code.startsWith('LC')) {
            console.log("LoyaltyCardBarcode: Detected loyalty card barcode");
            
            // Search for loyalty card
            const result = await this.searchLoyaltyCardByBarcode(parsed_code.code);
            
            console.log("LoyaltyCardBarcode: Scan result:", result);
            
            if (result.success) {
                console.log("LoyaltyCardBarcode: Card found and processed successfully");
                return true; // Handled
            } else {
                this.env.services.notification.add(
                    result.message || "Loyalty card not found",
                    {
                        type: "danger",
                        sticky: false,
                        duration: 3000,
                    }
                );
                return true; // Handled (even if not found)
            }
        }
        
        // Not a loyalty card, continue with normal product scan
        console.log("LoyaltyCardBarcode: Not a loyalty card, processing as product");
        return super.scan_product(...arguments);
    }
});

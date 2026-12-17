/** @odoo-module **/
import { Order } from "@point_of_sale/app/store/models";
import { patch } from "@web/core/utils/patch";

patch(Order.prototype, {
    setup() {
        super.setup(...arguments);
        console.log("LoyaltyCardBarcode: Order setup - initializing loyalty card support");

        // Add flag to track if loyalty card was scanned
        this.loyaltyCardScanned = false;
        this.loyaltyCardBarcode = null;
        this.loyaltyCardData = null;
        this.availablePoints = 0;
        this.pointsToUse = 0;
        this.showPointsPopup = false;
        
        // 🔥 NEW: Initialize couponPointChanges for tracking points like Odoo
        if (!this.couponPointChanges) {
            this.couponPointChanges = {};
        }

        console.log("LoyaltyCardBarcode: Order initialized with couponPointChanges");
    },

    /**
     * Set loyalty card from barcode scan - ENHANCED VERSION
     * @param {Object} cardInfo - Card information from barcode scan
     */
    setLoyaltyCardFromBarcode(cardInfo) {
        console.log("LoyaltyCardBarcode: setLoyaltyCardFromBarcode called");
        console.log("LoyaltyCardBarcode: Card info received:", cardInfo);
        console.log("LoyaltyCardBarcode: Card points:", cardInfo.points);

        this.loyaltyCardScanned = true;
        this.loyaltyCardBarcode = cardInfo.barcode;
        this.loyaltyCardData = cardInfo;
        this.availablePoints = cardInfo.points || 0;

        console.log("LoyaltyCardBarcode: Order state after setting card:");
        console.log("  - loyaltyCardScanned:", this.loyaltyCardScanned);
        console.log("  - loyaltyCardBarcode:", this.loyaltyCardBarcode);
        console.log("  - availablePoints:", this.availablePoints);
        console.log("  - loyaltyCardData:", this.loyaltyCardData);

        // Initialize coupons and couponPointChanges if not exists
        if (!this.coupons) {
            this.coupons = {};
            console.log("LoyaltyCardBarcode: Initialized coupons object");
        }

        if (!this.couponPointChanges) {
            this.couponPointChanges = {};
            console.log("LoyaltyCardBarcode: Initialized couponPointChanges object");
        }

        // 🔥 NEW: Calculate points earned from this order
        const orderTotal = this.get_total_with_tax();
        const pointsEarned = this._calculatePointsEarned(orderTotal);
        
        // Create coupon point change entry for native loyalty system
        this.couponPointChanges[cardInfo.card_id] = {
            points: pointsEarned, // Points gained in this order
            program_id: cardInfo.program_id,
            coupon_id: cardInfo.card_id,
            barcode: cardInfo.barcode,
            appliedRules: [],
        };

        console.log("🔥 NEW: Points tracking initialized:", {
            card_id: cardInfo.card_id,
            current_balance: cardInfo.points,
            points_earned: pointsEarned,
            couponPointChanges: this.couponPointChanges
        });

        // Set coupon data for compatibility
        const couponData = {
            id: cardInfo.card_id,
            code: cardInfo.code,
            barcode: cardInfo.barcode,
            program_id: cardInfo.program_id,
            partner_id: cardInfo.partner_id,
            points: cardInfo.points,
            balance: cardInfo.points,
            program_name: cardInfo.program_name,
        };

        console.log("LoyaltyCardBarcode: Creating coupon data:", couponData);

        this.coupons[cardInfo.card_id] = couponData;

        // Add to coupon cache for native system
        if (this.pos.couponCache) {
            this.pos.couponCache[cardInfo.card_id] = {
                id: cardInfo.card_id,
                code: cardInfo.code,
                program_id: cardInfo.program_id,
                partner_id: cardInfo.partner_id,
                balance: cardInfo.points,
                points: cardInfo.points,
            };
            console.log("LoyaltyCardBarcode: Added to coupon cache");
        }

        console.log("LoyaltyCardBarcode: Coupon data set successfully");
        console.log("LoyaltyCardBarcode: All coupons:", this.coupons);
        console.log("LoyaltyCardBarcode: Coupon point changes:", this.couponPointChanges);

        // Trigger rewards update
        if (this._updateRewards) {
            console.log("LoyaltyCardBarcode: Triggering _updateRewards");
            this._updateRewards();
        } else {
            console.log("LoyaltyCardBarcode: _updateRewards method not available");
        }
    },

    /**
     * 🔥 NEW: Calculate points earned from order total
     * @param {number} orderTotal - Total order amount
     * @returns {number} Points earned
     */
    _calculatePointsEarned(orderTotal) {
        // Default: 1 point for every 10 currency units
        // This should be configured based on your loyalty program rules
        const POINTS_PER_CURRENCY = 0.1; // 10% points back
        const pointsEarned = Math.floor(orderTotal * POINTS_PER_CURRENCY);
        
        console.log("LoyaltyCardBarcode: Calculating earned points:", {
            orderTotal: orderTotal,
            rate: POINTS_PER_CURRENCY,
            pointsEarned: pointsEarned
        });
        
        return pointsEarned;
    },

    /**
     * 🔥 NEW: Get real-time points balance (like Odoo native)
     * @param {number} coupon_id 
     * @returns {number} Available points after all calculations
     */
    _getRealCouponPoints(coupon_id) {
        let points = 0;
        
        // 1. Start with card balance
        if (this.loyaltyCardData && this.loyaltyCardData.card_id === coupon_id) {
            points = this.loyaltyCardData.points || 0;
        }
        
        // 2. Add points earned in this order
        if (this.couponPointChanges && this.couponPointChanges[coupon_id]) {
            points += this.couponPointChanges[coupon_id].points || 0;
        }
        
        // 3. Subtract points used in reward lines
        for (const line of this.get_orderlines()) {
            if (line.is_reward_line && line.coupon_id === coupon_id) {
                points -= line.points_cost || 0;
            }
        }
        
        console.log("LoyaltyCardBarcode: Real-time points calculation:", {
            coupon_id: coupon_id,
            initial_balance: this.loyaltyCardData?.points || 0,
            earned: this.couponPointChanges[coupon_id]?.points || 0,
            used: this._getUsedPoints(coupon_id),
            final: points
        });
        
        return points;
    },

    /**
     * 🔥 NEW: Get points used in this order
     * @param {number} coupon_id 
     * @returns {number} Points used
     */
    _getUsedPoints(coupon_id) {
        let used = 0;
        for (const line of this.get_orderlines()) {
            if (line.is_reward_line && line.coupon_id === coupon_id) {
                used += line.points_cost || 0;
            }
        }
        return used;
    },

    /**
     * Enhanced applyLoyaltyPoints with proper points tracking
     * @param {number} userSelectedPoints - Points to apply
     * @returns {Object} Result with success status
     */
    async applyLoyaltyPoints(userSelectedPoints) {
        console.log("🚀=".repeat(80));
        console.log("🚀 LoyaltyCardBarcode: ENHANCED applyLoyaltyPoints with POINTS TRACKING");
        console.log("🚀 User selected points:", userSelectedPoints);
        console.log("🚀 Current available points:", this.availablePoints);
        console.log("🚀 Loyalty card data:", this.loyaltyCardData);
        console.log("🚀 Current couponPointChanges:", this.couponPointChanges);
        console.log("🚀=".repeat(80));

        // Input validation
        if (userSelectedPoints < 0) {
            console.error("❌ LoyaltyCardBarcode: Points cannot be negative");
            return { success: false, error: "Points cannot be negative" };
        }

        if (userSelectedPoints > this.availablePoints) {
            console.error("❌ LoyaltyCardBarcode: Cannot use more points than available");
            console.error("❌ Requested:", userSelectedPoints, "Available:", this.availablePoints);
            return { success: false, error: "Not enough points available" };
        }

        if (!this.loyaltyCardData) {
            console.error("❌ LoyaltyCardBarcode: No loyalty card data available");
            return { success: false, error: "No loyalty card found" };
        }

        console.log("✅ LoyaltyCardBarcode: Input validation passed");

        // Remove existing loyalty discount lines
        console.log("🧹 LoyaltyCardBarcode: Removing existing loyalty discount lines");
        this.removeLoyaltyDiscountLines();

        // Apply rewards using the advanced system
        const result = await this.applyPointsToOrder(
            userSelectedPoints,
            this.loyaltyCardData.card_id,
            this.loyaltyCardData.program_id
        );

        console.log("🏁 LoyaltyCardBarcode: Advanced system result:", result);

        if (result.success) {
            this.pointsToUse = result.totalPointsUsed;

            // 🔥 NEW: Update points earned based on new order total after discounts
            const newOrderTotal = this.get_total_with_tax();
            const newPointsEarned = this._calculatePointsEarned(newOrderTotal);
            
            if (this.couponPointChanges[this.loyaltyCardData.card_id]) {
                this.couponPointChanges[this.loyaltyCardData.card_id].points = newPointsEarned;
                console.log("🔥 Updated points earned after discount:", newPointsEarned);
            }

            console.log("✅ LoyaltyCardBarcode: Points applied successfully");
            console.log("✅ Original available points (card balance):", this.availablePoints);
            console.log("✅ Total points used:", result.totalPointsUsed);
            console.log("✅ Points earned from order:", newPointsEarned);
            console.log("✅ Final balance will be:", this.availablePoints + newPointsEarned - result.totalPointsUsed);
        } else {
            console.error("❌ LoyaltyCardBarcode: Failed to apply points:", result.message);
        }

        return result;
    },

    /**
     * Export for JSON - Enhanced to include couponPointChanges
     */
    export_as_JSON() {
        const json = super.export_as_JSON(...arguments);

        if (this.loyaltyCardBarcode) {
            json.loyalty_card_barcode = this.loyaltyCardBarcode;
            json.loyalty_points_to_use = this.pointsToUse;
            json.loyalty_available_points = this.availablePoints;
        }

        // 🔥 NEW: Add couponPointChanges for backend points processing
        if (this.couponPointChanges && Object.keys(this.couponPointChanges).length > 0) {
            json.couponPointChanges = this.couponPointChanges;
            console.log("LoyaltyCardBarcode: Exporting couponPointChanges:", this.couponPointChanges);
        }

        return json;
    },

    /**
     * Import from JSON - Enhanced to restore couponPointChanges
     */
    init_from_JSON(json) {
        super.init_from_JSON(...arguments);

        if (json.loyalty_card_barcode) {
            this.loyaltyCardBarcode = json.loyalty_card_barcode;
            this.loyaltyCardScanned = true;
            this.pointsToUse = json.loyalty_points_to_use || 0;
            this.availablePoints = json.loyalty_available_points || 0;
        }

        // 🔥 NEW: Restore couponPointChanges
        if (json.couponPointChanges) {
            this.couponPointChanges = json.couponPointChanges;
            console.log("LoyaltyCardBarcode: Restored couponPointChanges from JSON");
        }
    },

    // Keep all other existing methods...
    // (The rest of the methods remain the same from the original file)
    // Including: applyPointsToOrder, findApplicableReward, removeLoyaltyDiscountLines,
    // setPointsToUse, getPointsToUse, getAvailablePoints, etc.

    // ... (Include all the other methods from the original file here)
});

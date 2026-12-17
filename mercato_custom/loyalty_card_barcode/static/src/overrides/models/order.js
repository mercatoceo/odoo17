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
        this.showPointsPopup = false; // Control points popup visibility

        console.log("LoyaltyCardBarcode: Order initialized with default values");
    },

    /**
     * Set loyalty card from barcode scan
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

        // Create coupon point change entry for native loyalty system
        this.couponPointChanges[cardInfo.card_id] = {
            points: 0, // Points gained in this order (0 initially)
            program_id: cardInfo.program_id,
            coupon_id: cardInfo.card_id,
            barcode: cardInfo.barcode,
            appliedRules: [],
        };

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
     * فانكشن شامل لتطبيق المكافآت بناءً على عدد النقاط المحددة من المستخدم - النسخة النهائية المصححة
     * @param {number} userSelectedPoints - عدد النقاط التي اختارها المستخدم
     * @returns {Object} نتيجة التطبيق
     */
    async applyLoyaltyPoints(userSelectedPoints) {
        console.log("🚀=".repeat(80));
        console.log("🚀 LoyaltyCardBarcode: FINAL FIXED applyLoyaltyPoints SYSTEM STARTED");
        console.log("🚀 User selected points:", userSelectedPoints);
        console.log("🚀 Current available points:", this.availablePoints);
        console.log("🚀 Loyalty card data:", this.loyaltyCardData);
        console.log("🚀=".repeat(80));

        // التحقق من صحة المدخلات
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

        // إزالة أي خصومات ولاء سابقة
        console.log("🧹 LoyaltyCardBarcode: Removing existing loyalty discount lines");
        this.removeLoyaltyDiscountLines();

        // استخدام النظام المتقدم لتطبيق المكافآت
        const result = await this.applyPointsToOrder(
            userSelectedPoints,
            this.loyaltyCardData.card_id,
            this.loyaltyCardData.program_id
        );

        console.log("🏁 LoyaltyCardBarcode: Advanced system result:", result);

        if (result.success) {
            this.pointsToUse = result.totalPointsUsed;

            // تحديث النقاط المتاحة بعد الاستخدام
            const pointsUsedActually = result.totalPointsUsed || 0;
            const originalAvailable = this.availablePoints;

            // النقاط المتاحة تبقى كما هي (رصيد الكارت)
            // فقط pointsToUse يعكس ما تم استخدامه فعلياً

            console.log("✅ LoyaltyCardBarcode: FIXED - Points applied successfully");
            console.log("✅ Original available points (card balance):", originalAvailable);
            console.log("✅ Total points used:", result.totalPointsUsed);
            console.log("✅ Remaining points for this order:", result.remainingPoints);
            console.log("✅ Applied rewards:", result.appliedRewards);
            console.log("✅ Points to use (updated):", this.pointsToUse);
        } else {
            console.error("❌ LoyaltyCardBarcode: Failed to apply points:", result.message);
        }

        return result;
    },

    /**
     * فانكشن شامل لتطبيق المكافآت بناءً على عدد النقاط المتاحة - النسخة النهائية المصححة
     * @param {number} availablePoints - عدد النقاط المتاحة
     * @param {number} couponId - معرف الكوبون/الكارت
     * @param {number} programId - معرف البرنامج (اختياري)
     * @returns {Object} نتيجة التطبيق
     */
    async applyPointsToOrder(availablePoints, couponId, programId = null) {
        const appliedRewards = [];
        const errors = [];

        console.log("🎯=".repeat(60));
        console.log("🎯 LoyaltyCardBarcode: FINAL FIXED applyPointsToOrder STARTED");
        console.log("🎯 Available Points:", availablePoints);
        console.log("🎯 Coupon ID:", couponId);
        console.log("🎯 Program ID:", programId);
        console.log("🎯=".repeat(60));

        try {
            // 1. الحصول على المكافآت المتاحة بناءً على النقاط
            console.log("📋 LoyaltyCardBarcode: Step 1 - Getting claimable rewards...");
            const claimableRewards = this.getClaimableRewards(couponId, false);

            // تحليل مفصل للمكافآت
            console.log("🔍 =================DETAILED REWARDS ANALYSIS=================");
            console.log("🔍 Total claimable rewards found:", claimableRewards?.length || 0);

            if (claimableRewards && claimableRewards.length > 0) {
                claimableRewards.forEach((claimableReward, index) => {
                    const reward = claimableReward.reward;
                    console.log(`🔍 =============== REWARD ${index + 1} DETAILS ===============`);
                    console.log(`🔍 Reward ID: ${reward.id}`);
                    console.log(`🔍 Reward Name: ${reward.display_name}`);
                    console.log(`🔍 Reward Type: ${reward.reward_type}`);
                    console.log(`🔍 Required Points: ${reward.required_points}`);
                    console.log(`🔍 Discount: ${reward.discount}`);
                    console.log(`🔍 Discount Mode: ${reward.discount_mode}`);
                    console.log(`🔍 Discount Applicability: ${reward.discount_applicability}`);
                    console.log(`🔍 Max Amount: ${reward.discount_max_amount}`);

                    if (reward.discount_line_product_id) {
                        console.log(`🔍 Discount Line Product ID: ${reward.discount_line_product_id[0]}`);
                        console.log(`🔍 Discount Line Product Name: ${reward.discount_line_product_id[1]}`);
                    }

                    if (reward.reward_type === 'discount') {
                        console.log(`🔍 ===== DISCOUNT ANALYSIS =====`);
                        if (reward.discount_applicability === 'cheapest') {
                            console.log(`🔍 🎯 THIS IS A CHEAPEST PRODUCT DISCOUNT!`);
                            console.log(`🔍 🎯 Applies to: أرخص منتج في الطلب`);
                            console.log(`🔍 🎯 Mode: ${reward.discount_mode} - ${reward.discount}%`);
                        } else if (reward.discount_applicability === 'order') {
                            console.log(`🔍 📦 THIS IS AN ORDER-WIDE DISCOUNT!`);
                            console.log(`🔍 📦 Applies to: كامل الطلب`);
                            console.log(`🔍 📦 Mode: ${reward.discount_mode} - ${reward.discount}%`);
                        } else if (reward.discount_applicability === 'specific') {
                            console.log(`🔍 🎪 THIS IS A SPECIFIC PRODUCT DISCOUNT!`);
                            console.log(`🔍 🎪 Applies to: منتجات محددة`);
                            console.log(`🔍 🎪 Mode: ${reward.discount_mode} - ${reward.discount}%`);
                        }
                        console.log(`🔍 ===========================`);
                    }

                    console.log(`🔍 ================================================`);
                });
            } else {
                console.log("🔍 ⚠️ No claimable rewards found");
            }
            console.log("🔍 =======================================================");

            if (!claimableRewards || claimableRewards.length === 0) {
                console.warn("⚠️ LoyaltyCardBarcode: No claimable rewards found");
                return {
                    success: false,
                    message: "لا توجد مكافآت متاحة لهذا العدد من النقاط",
                    appliedRewards: [],
                };
            }

            // 2. ترتيب المكافآت حسب الأولوية
            console.log("🔀 LoyaltyCardBarcode: Step 2 - Sorting rewards by priority...");
            const sortedRewards = this._sortRewardsByPriority(claimableRewards, availablePoints);

            console.log("🔀 LoyaltyCardBarcode: Sorted rewards:", sortedRewards.length);
            sortedRewards.forEach((reward, index) => {
                console.log(`🔀 LoyaltyCardBarcode: Priority ${index + 1}:`, {
                    id: reward.reward?.id,
                    type: reward.reward?.reward_type,
                    required_points: reward.reward?.required_points,
                    discount: reward.reward?.discount,
                    discount_mode: reward.reward?.discount_mode,
                    applicability: reward.reward?.discount_applicability
                });
            });

            // 3. تطبيق المكافآت بناءً على النقاط المتاحة - النسخة النهائية المصححة
            console.log("⚙️ LoyaltyCardBarcode: Step 3 - Applying rewards with FINAL FIXED LOGIC...");
            let remainingPoints = availablePoints;

            for (const [index, rewardOption] of sortedRewards.entries()) {
                const { reward, coupon_id, potentialQty } = rewardOption;

                console.log(`⚙️ LoyaltyCardBarcode: Processing reward ${index + 1}/${sortedRewards.length}`);
                console.log(`⚙️ LoyaltyCardBarcode: Reward details:`, {
                    id: reward.id,
                    type: reward.reward_type,
                    required_points: reward.required_points,
                    remaining_points: remainingPoints,
                    applicability: reward.discount_applicability
                });

                // التحقق من توفر النقاط الكافية
                if (remainingPoints < reward.required_points) {
                    console.log(`⚠️ LoyaltyCardBarcode: Skipping reward ${reward.id} - insufficient points`);
                    continue;
                }

                // ✅ إصلاح نهائي: معالجة خاصة لخصم أرخص منتج
                if (reward.discount_applicability === "cheapest") {
                    console.log(`🎯 LoyaltyCardBarcode: FINAL FIX - Applying CHEAPEST product discount (ONE TIME ONLY)`);

                    // تطبيق واحد فقط بغض النظر عن عدد النقاط المتاحة
                    const result = await this._applyDiscountReward(
                        reward,
                        coupon_id,
                        reward.required_points, // فقط النقاط المطلوبة لتطبيق واحد
                        1 // تطبيق واحد فقط
                    );

                    if (result && result.success) {
                        remainingPoints -= result.pointsUsed;
                        appliedRewards.push({
                            reward: reward,
                            pointsUsed: result.pointsUsed,
                            value: result.value,
                            type: reward.reward_type,
                            applications: 1, // تطبيق واحد فقط
                            description: result.description
                        });

                        console.log(`✅ LoyaltyCardBarcode: Cheapest discount applied (SINGLE APPLICATION)`);
                    }

                    // ننتقل للمكافأة التالية (لا نكرر نفس المكافأة)
                    continue;
                }

                // للمكافآت الأخرى (order-wide discount, products, etc.)
                let pointsToUseForReward = Math.min(
                    remainingPoints,
                    Math.floor(remainingPoints / reward.required_points) * reward.required_points
                );

                if (pointsToUseForReward < reward.required_points) {
                    console.log(`⚠️ LoyaltyCardBarcode: Insufficient points for reward ${reward.id}`);
                    continue;
                }

                console.log(`🔄 LoyaltyCardBarcode: Using ${pointsToUseForReward} points for reward ${reward.id}`);

                // تحديد نوع المكافأة وتطبيقها
                let result = null;

                switch (reward.reward_type) {
                    case "discount":
                        console.log("💰 LoyaltyCardBarcode: Applying order-wide discount...");
                        result = await this._applyDiscountReward(
                            reward,
                            coupon_id,
                            pointsToUseForReward,
                            1
                        );
                        break;

                    case "product":
                        console.log("🎁 LoyaltyCardBarcode: Applying product reward...");
                        const totalQty = Math.floor(pointsToUseForReward / reward.required_points)
                            * reward.reward_product_qty;
                        result = await this._applyProductReward(
                            reward,
                            coupon_id,
                            pointsToUseForReward,
                            totalQty,
                            1
                        );
                        break;

                    case "global":
                        console.log("🌍 LoyaltyCardBarcode: Applying global discount...");
                        result = await this._applyGlobalDiscount(
                            reward,
                            coupon_id,
                            pointsToUseForReward
                        );
                        break;

                    default:
                        console.warn(`⚠️ LoyaltyCardBarcode: Unknown reward type: ${reward.reward_type}`);
                        break;
                }

                if (result && result.success) {
                    const pointsUsed = result.pointsUsed || 0;

                    console.log(`✅ LoyaltyCardBarcode: Reward ${reward.id} applied successfully`);
                    console.log(`✅ Points used: ${pointsUsed}, Value: ${result.value}`);

                    remainingPoints -= pointsUsed;

                    const applicationsCount = Math.floor(pointsUsed / reward.required_points);
                    appliedRewards.push({
                        reward: reward,
                        pointsUsed: pointsUsed,
                        value: result.value,
                        type: reward.reward_type,
                        applications: applicationsCount,
                        description: this._generateRewardDescription(reward, applicationsCount, result.value, pointsUsed)
                    });
                } else if (result && result.error) {
                    console.error(`❌ LoyaltyCardBarcode: Reward ${reward.id} failed:`, result.error);
                    errors.push(result.error);
                }

                // إيقاف التطبيق إذا انتهت النقاط
                if (remainingPoints <= 0) {
                    console.log("🏁 LoyaltyCardBarcode: All points used, stopping");
                    break;
                }
            }

            // 4. تحديث العرض
            console.log("🔄 LoyaltyCardBarcode: Step 4 - Updating rewards display...");
            if (this._updateRewards) {
                await this._updateRewards();
                console.log("🔄 LoyaltyCardBarcode: Rewards display updated");
            }

            const finalResult = {
                success: true,
                appliedRewards: appliedRewards,
                remainingPoints: remainingPoints,
                totalPointsUsed: availablePoints - remainingPoints,
                errors: errors
            };

            console.log("🎉=".repeat(60));
            console.log("🎉 LoyaltyCardBarcode: FINAL FIXED applyPointsToOrder COMPLETED");
            console.log("🎉 Final Result:", finalResult);
            console.log("🎉=".repeat(60));

            return finalResult;

        } catch (error) {
            console.error("💥=".repeat(60));
            console.error("💥 LoyaltyCardBarcode: CRITICAL ERROR in applyPointsToOrder");
            console.error("💥 Error:", error);
            console.error("💥 Stack:", error.stack);
            console.error("💥=".repeat(60));

            return {
                success: false,
                message: error.message || "حدث خطأ أثناء تطبيق النقاط",
                appliedRewards: [],
            };
        }
    },

    /**
     * Find applicable reward based on points (Legacy method - kept for compatibility)
     * @param {Object} program - Loyalty program
     * @param {number} points - Points to use
     * @returns {Object|null} Reward or null
     */
    findApplicableReward(program, points) {
        console.log("🔍 LoyaltyCardBarcode: findApplicableReward (LEGACY METHOD)");

        const rewards = program.rewards || [];
        console.log("🔍 Available rewards:", rewards.length);

        const applicableRewards = rewards.filter(reward => {
            if (reward.reward_type !== 'discount') return false;
            if (reward.required_points > points) return false;
            return true;
        });

        if (applicableRewards.length === 0) {
            return null;
        }

        // Return the best reward
        const bestReward = applicableRewards.reduce((best, current) => {
            return current.required_points > best.required_points ? current : best;
        });

        console.log("🔍 Selected best reward:", bestReward.id);
        return bestReward;
    },

    /**
     * Remove existing loyalty discount lines
     */
    removeLoyaltyDiscountLines() {
        console.log("🧹 LoyaltyCardBarcode: Removing existing loyalty discount lines");

        const linesToRemove = this.get_orderlines().filter(line => {
            return line.is_reward_line && line.coupon_id === this.loyaltyCardData?.card_id;
        });

        console.log("🧹 Lines to remove:", linesToRemove.length);

        linesToRemove.forEach(line => {
            this.removeOrderline(line);
        });
    },

    /**
     * Set points to use for this order (deprecated - use applyLoyaltyPoints instead)
     * @param {number} points - Number of points to use
     */
    setPointsToUse(points) {
        console.log("⚠️ LoyaltyCardBarcode: setPointsToUse (DEPRECATED - use applyLoyaltyPoints)");
        this.pointsToUse = points;
        return true;
    },

    /**
     * Get points to use for this order
     * @returns {number} Points to use
     */
    getPointsToUse() {
        return this.pointsToUse || 0;
    },

    /**
     * Get available points
     * @returns {number} Available points
     */
    getAvailablePoints() {
        const points = this.availablePoints || 0;
        const actualUsed = this.pointsToUse || 0;

        // تم إزالة الـ log نهائياً - كان بيطلع كل ثانية!
        // لو عايز تشوف القيم, فعّله بشرط:
        // if (this.showPointsPopup && !this.hasLoggedAvailablePoints) {
        //     console.log("LoyaltyCardBarcode: getAvailablePoints:", {
        //         card_balance: points,
        //         points_used_in_order: actualUsed,
        //         display_remaining: points - actualUsed
        //     });
        //     this.hasLoggedAvailablePoints = true;
        // }

        return points;
    },

    /**
     * Get loyalty card barcode if scanned
     * @returns {string|null} The barcode or null
     */
    getLoyaltyCardBarcode() {
        return this.loyaltyCardBarcode;
    },

    /**
     * Check if loyalty card was scanned
     * @returns {boolean} True if card was scanned
     */
    hasScannedLoyaltyCard() {
        return this.loyaltyCardScanned;
    },

    /**
     * Clear loyalty card data
     */
    clearLoyaltyCard() {
        console.log("🧹 LoyaltyCardBarcode: Clearing all loyalty card data");

        this.loyaltyCardScanned = false;
        this.loyaltyCardBarcode = null;
        this.loyaltyCardData = null;
        this.availablePoints = 0;
        this.pointsToUse = 0;
        this.showPointsPopup = false;

        // Clear coupons related to barcode scan
        if (this.coupons) {
            Object.keys(this.coupons).forEach(key => {
                if (this.coupons[key].barcode) {
                    delete this.coupons[key];
                }
            });
        }

        // Trigger rewards update
        if (this._updateRewards) {
            this._updateRewards();
        }

        console.log("✅ LoyaltyCardBarcode: Loyalty card data cleared");
    },

    /**
     * Export for JSON
     */
    export_as_JSON() {
        const json = super.export_as_JSON(...arguments);

        if (this.loyaltyCardBarcode) {
            json.loyalty_card_barcode = this.loyaltyCardBarcode;
            json.loyalty_points_to_use = this.pointsToUse;
            json.loyalty_available_points = this.availablePoints;
        }

        return json;
    },

    /**
     * Import from JSON
     */
    init_from_JSON(json) {
        super.init_from_JSON(...arguments);

        if (json.loyalty_card_barcode) {
            this.loyaltyCardBarcode = json.loyalty_card_barcode;
            this.loyaltyCardScanned = true;
            this.pointsToUse = json.loyalty_points_to_use || 0;
            this.availablePoints = json.loyalty_available_points || 0;
        }
    },

    /**
     * Validate order
     */
    async validate() {
        if (this.loyaltyCardBarcode) {
            console.log("✅ LoyaltyCardBarcode: Validating order with loyalty card");
        }

        return super.validate(...arguments);
    },

    // ===============================================
    // فانكشنات مساعدة للنظام المتقدم - النسخة النهائية
    // ===============================================

    /**
     * ترتيب المكافآت حسب الأولوية
     */
    _sortRewardsByPriority(claimableRewards, availablePoints) {
        console.log("🏆 LoyaltyCardBarcode: Sorting rewards by priority");

        const sorted = claimableRewards.sort((a, b) => {
            // أولوية 1: المحافظ الإلكترونية وكروت الهدايا
            if (["ewallet", "gift_card"].includes(a.reward.program_id?.program_type)) {
                return -1;
            }
            if (["ewallet", "gift_card"].includes(b.reward.program_id?.program_type)) {
                return 1;
            }

            // أولوية 2: الخصومات على كامل الطلب
            if (a.reward.discount_applicability === "order") {
                return -1;
            }
            if (b.reward.discount_applicability === "order") {
                return 1;
            }

            // أولوية 3: حسب نسبة الاستفادة
            const ratioA = this._calculateRewardRatio(a.reward, availablePoints);
            const ratioB = this._calculateRewardRatio(b.reward, availablePoints);

            return ratioB - ratioA;
        });

        return sorted;
    },

    /**
     * حساب نسبة الاستفادة من المكافأة
     */
    _calculateRewardRatio(reward, points) {
        let ratio = 0;

        if (reward.reward_type === "discount") {
            if (reward.discount_mode === "percent") {
                ratio = reward.discount / reward.required_points;
            } else if (reward.discount_mode === "per_order") {
                ratio = reward.discount / reward.required_points;
            } else if (reward.discount_mode === "per_point") {
                ratio = reward.discount;
            }
        } else if (reward.reward_type === "product") {
            const product = this.pos.db.get_product_by_id(reward.reward_product_ids?.[0]);
            if (product) {
                ratio = (product.lst_price * reward.reward_product_qty) / reward.required_points;
            }
        }

        return ratio;
    },

    /**
     * تطبيق مكافأة خصم - النسخة النهائية المصححة
     * @param {Object} reward - المكافأة
     * @param {number} coupon_id - معرف الكوبون
     * @param {number} totalPointsToUse - إجمالي النقاط المراد استخدامها
     * @param {number} iteration - رقم التكرار
     * @returns {Object} نتيجة التطبيق
     */
    async _applyDiscountReward(reward, coupon_id, totalPointsToUse, iteration = 1) {
        console.log("💰=".repeat(50));
        console.log("💰 LoyaltyCardBarcode: FINAL FIXED _applyDiscountReward");
        console.log("💰 Reward ID:", reward.id);
        console.log("💰 Discount applicability:", reward.discount_applicability);
        console.log("💰 Discount mode:", reward.discount_mode);
        console.log("💰 Discount value:", reward.discount);
        console.log("💰 Required points:", reward.required_points);
        console.log("💰 Total points to use:", totalPointsToUse);
        console.log("💰=".repeat(50));

        const originalOrderTotal = this.get_total_with_tax();
        let totalDiscountValue = 0;
        let pointsUsedActually = 0;

        console.log("💰 Original order total:", originalOrderTotal);

        // ✅ إصلاح نهائي: التعامل الصحيح مع كل نوع خصم
        if (reward.discount_applicability === "cheapest") {
            console.log("💰 FINAL FIX: Applying discount to CHEAPEST product ONLY (ONE TIME)");

            // العثور على أرخص منتج
            const orderLines = this.get_orderlines().filter(line => !line.is_reward_line);

            if (orderLines.length === 0) {
                console.error("💰 No products in order");
                return { success: false, error: "لا توجد منتجات في الطلب" };
            }

            const cheapestLine = orderLines.reduce((cheapest, current) => {
                const cheapestPrice = cheapest.get_price_with_tax();
                const currentPrice = current.get_price_with_tax();
                return currentPrice < cheapestPrice ? current : cheapest;
            });

            const cheapestPrice = cheapestLine.get_price_with_tax();

            console.log("💰 Cheapest product:", {
                name: cheapestLine.product.display_name,
                price: cheapestPrice,
                quantity: cheapestLine.quantity
            });

            // ✅ تطبيق واحد فقط على أرخص منتج
            if (reward.discount_mode === "percent") {
                totalDiscountValue = cheapestPrice * (reward.discount / 100);
                pointsUsedActually = reward.required_points; // نقاط لتطبيق واحد فقط

                console.log("💰 SINGLE application on cheapest:", {
                    cheapest_price: cheapestPrice,
                    discount_percent: reward.discount,
                    discount_value: totalDiscountValue,
                    points_used: pointsUsedActually
                });
            }

        } else if (reward.discount_applicability === "order") {
            console.log("💰 Applying discount to ENTIRE order");

            const applicationsCount = Math.floor(totalPointsToUse / reward.required_points);

            if (reward.discount_mode === "percent") {
                const totalDiscountPercent = reward.discount * applicationsCount;
                totalDiscountValue = originalOrderTotal * (totalDiscountPercent / 100);
                pointsUsedActually = applicationsCount * reward.required_points;

                console.log("💰 Order-wide percent discount:", {
                    applications: applicationsCount,
                    total_percent: totalDiscountPercent,
                    discount_value: totalDiscountValue,
                    points_used: pointsUsedActually
                });

            } else if (reward.discount_mode === "per_order") {
                totalDiscountValue = Math.min(
                    reward.discount * applicationsCount,
                    originalOrderTotal
                );
                pointsUsedActually = applicationsCount * reward.required_points;

                console.log("💰 Order-wide fixed discount:", {
                    applications: applicationsCount,
                    discount_per_app: reward.discount,
                    total_discount: totalDiscountValue,
                    points_used: pointsUsedActually
                });

            } else if (reward.discount_mode === "per_point") {
                totalDiscountValue = totalPointsToUse * reward.discount;
                pointsUsedActually = totalPointsToUse;

                console.log("💰 Per-point discount:", {
                    points_used: pointsUsedActually,
                    discount_per_point: reward.discount,
                    total_discount: totalDiscountValue
                });
            }

        } else if (reward.discount_applicability === "specific") {
            console.log("💰 Applying discount to SPECIFIC products");
            // يمكن تطويره لاحقاً
            console.warn("💰 Specific product discount needs implementation");
            totalDiscountValue = 0;
        }

        // التحقق من الحد الأقصى للخصم
        if (reward.discount_max_amount && totalDiscountValue > reward.discount_max_amount) {
            const originalDiscount = totalDiscountValue;
            totalDiscountValue = reward.discount_max_amount;
            console.log("💰 Max discount limit applied:", {
                original: originalDiscount,
                max: reward.discount_max_amount,
                final: totalDiscountValue
            });
        }

        // التحقق من صحة القيم
        if (totalDiscountValue <= 0 || pointsUsedActually <= 0) {
            console.error("💰 Invalid discount values:", {
                discount: totalDiscountValue,
                points: pointsUsedActually
            });
            return { success: false, error: "قيمة خصم غير صحيحة" };
        }

        try {
            // إضافة خط الخصم
            console.log("💰 Adding discount line to order...");

            let discountProduct = this.pos.db.get_product_by_id(
                reward.discount_line_product_id?.[0]
            );

            if (!discountProduct) {
                console.warn("💰 Discount product not found, using fallback");
                const allProducts = this.pos.db.get_product_by_category(0) || [];
                discountProduct = allProducts.find(p => p.available_in_pos) || allProducts[0];
            }

            if (!discountProduct) {
                console.error("💰 No products available for discount line");
                return { success: false, error: "لا يوجد منتج متاح لخط الخصم" };
            }

            // إضافة خط الخصم
            const orderLine = this.add_product(discountProduct, {
                price: -totalDiscountValue,
                quantity: 1,
                merge: false,
                extras: {
                    is_reward_line: true,
                    reward_id: reward.id,
                    coupon_id: coupon_id,
                    points_cost: pointsUsedActually,
                    reward_identifier_code: this._newRandomRewardCode(),
                    loyalty_fixed_discount: true,
                    loyalty_total_value: totalDiscountValue,
                    loyalty_total_points: pointsUsedActually,
                    loyalty_discount_type: reward.discount_applicability
                }
            });

            // تحديث اسم الخط
            if (orderLine) {
                try {
                    const description = reward.discount_applicability === "cheapest"
                        ? `Loyalty: ${reward.discount}% off cheapest (${pointsUsedActually} pts)`
                        : `Loyalty: ${reward.discount}% discount (${pointsUsedActually} pts)`;

                    if (orderLine.set_full_product_name) {
                        orderLine.set_full_product_name(description);
                    } else if (orderLine.product) {
                        orderLine.product.display_name = description;
                    }

                    console.log("💰 Discount line created successfully");
                } catch (nameError) {
                    console.warn("💰 Could not update line name:", nameError.message);
                }
            }

            const result = {
                success: true,
                pointsUsed: pointsUsedActually,
                value: totalDiscountValue,
                description: `خصم ${totalDiscountValue.toFixed(2)} جنيه (${pointsUsedActually} نقطة)`
            };

            console.log("✅ Discount applied successfully:", result);
            console.log("💰=".repeat(50));

            return result;

        } catch (error) {
            console.error("💰 Error applying discount:", error);
            return {
                success: false,
                error: "خطأ في تطبيق الخصم: " + error.message
            };
        }
    },

    /**
     * تطبيق مكافأة منتج مجاني
     */
    async _applyProductReward(reward, coupon_id, availablePoints, maxQty, iteration = 1) {
        console.log("🎁 LoyaltyCardBarcode: Applying product reward");

        const product = this.pos.db.get_product_by_id(reward.reward_product_ids?.[0]);

        if (!product) {
            console.error("🎁 Product not found");
            return { success: false, error: "المنتج المجاني غير متاح" };
        }

        const freeQty = reward.reward_product_qty;
        const pointsToUse = reward.required_points;

        if (freeQty <= 0) {
            return { success: false, error: "كمية غير صحيحة" };
        }

        const productPrice = product.get_price
            ? product.get_price(this.pricelist, freeQty)
            : product.lst_price * freeQty;

        try {
            this.add_product(product, {
                price: 0,
                quantity: freeQty,
                merge: false,
                extras: {
                    is_reward_line: true,
                    reward_id: reward.id,
                    reward_product_id: product.id,
                    coupon_id: coupon_id,
                    points_cost: pointsToUse,
                    reward_identifier_code: this._newRandomRewardCode()
                }
            });

            return {
                success: true,
                pointsUsed: pointsToUse,
                value: productPrice,
                description: `${freeQty} ${product.display_name} مجاناً`
            };

        } catch (error) {
            console.error("🎁 Error:", error);
            return { success: false, error: error.message };
        }
    },

    /**
     * تطبيق خصم عام
     */
    async _applyGlobalDiscount(reward, coupon_id, availablePoints) {
        console.log("🌍 LoyaltyCardBarcode: Applying global discount");

        try {
            // إزالة خصومات عامة سابقة أقل
            const existingGlobalDiscounts = this._getGlobalDiscountLines();

            for (const line of existingGlobalDiscounts) {
                const existingReward = this.pos.reward_by_id?.[line.reward_id];
                if (existingReward && existingReward.discount < reward.discount) {
                    this.removeOrderline(line);
                } else if (existingReward) {
                    return { success: false, error: "يوجد خصم أفضل" };
                }
            }

            const orderTotal = this.get_total_with_tax();
            const discountValue = orderTotal * (reward.discount / 100);
            const pointsToUse = reward.clear_wallet ? availablePoints : reward.required_points;

            let discountProduct = this.pos.db.get_product_by_id(reward.discount_line_product_id);

            if (!discountProduct) {
                discountProduct = {
                    id: -2,
                    display_name: "Global Loyalty Discount",
                    lst_price: 0,
                    taxes_id: []
                };
            }

            this.add_product(discountProduct, {
                price: -discountValue,
                quantity: 1,
                merge: false,
                extras: {
                    is_reward_line: true,
                    reward_id: reward.id,
                    coupon_id: coupon_id,
                    points_cost: pointsToUse,
                    reward_identifier_code: this._newRandomRewardCode()
                }
            });

            return {
                success: true,
                pointsUsed: pointsToUse,
                value: discountValue,
                description: `خصم عام ${reward.discount}%`
            };

        } catch (error) {
            console.error("🌍 Error:", error);
            return { success: false, error: error.message };
        }
    },

    /**
     * الحصول على سطور الخصم العام
     */
    _getGlobalDiscountLines() {
        return this.get_orderlines().filter(line => {
            return line.is_reward_line &&
                   line.reward_id &&
                   this.pos.reward_by_id?.[line.reward_id]?.discount_applicability === "order";
        });
    },

    _generateRewardDescription(reward, applications, totalValue, totalPoints) {
        let description = "";

        if (reward.reward_type === "discount") {
            if (applications === 1) {
                description = `خصم ${totalValue.toFixed(2)} باستخدام ${totalPoints} نقطة`;
            } else {
                description = `خصم ${totalValue.toFixed(2)} (${applications}×) باستخدام ${totalPoints} نقطة`;
            }
        } else if (reward.reward_type === "product") {
            const product = this.pos.db.get_product_by_id(reward.reward_product_ids?.[0]);
            const productName = product?.display_name || "منتج";
            const totalQty = applications * reward.reward_product_qty;
            description = `${totalQty} ${productName} مجاناً (${totalPoints} نقطة)`;
        } else if (reward.reward_type === "global") {
            description = `خصم عام ${reward.discount}% (${totalPoints} نقطة)`;
        }

        return description;
    },

    _newRandomRewardCode() {
        return (Math.random() + 1).toString(36).substring(3);
    }
});
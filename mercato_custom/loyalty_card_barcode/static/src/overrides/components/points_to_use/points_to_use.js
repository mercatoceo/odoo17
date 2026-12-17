/** @odoo-module **/
import { Component, useState, useRef, onMounted, onWillUnmount } from "@odoo/owl";
import { usePos } from "@point_of_sale/app/store/pos_hook";
import { useService } from "@web/core/utils/hooks";

export class PointsToUse extends Component {
    static template = "loyalty_card_barcode.PointsToUse";

    setup() {
        console.log("PointsToUse: Component setup started");

        this.pos = usePos();
        this.notification = useService("notification");
        this.inputRef = useRef("pointsInput");

        this.state = useState({
            pointsToUse: 0,
            availablePoints: 0,
            isVisible: false,
            isApplying: false,
            appliedPoints: 0,
        });

        console.log("PointsToUse: Initial state:", this.state);

        onMounted(() => {
            console.log("PointsToUse: Component mounted");
            this.updateState();

            // Set up interval to check for updates
            this.updateInterval = setInterval(() => {
                this.updateState();
            }, 200); // Check every 200ms for faster response

            console.log("PointsToUse: Update interval started");
        });

        onWillUnmount(() => {
            console.log("PointsToUse: Component unmounting");
            if (this.updateInterval) {
                clearInterval(this.updateInterval);
                console.log("PointsToUse: Update interval cleared");
            }
        });
    }

    updateState() {
        const order = this.pos.get_order();

        if (!order) {
            if (this.state.isVisible) {
                console.log("PointsToUse: No order, hiding popup");
                this.state.isVisible = false;
            }
            return;
        }

        // Check if popup should be visible
        const shouldBeVisible = !!(order.loyaltyCardScanned && order.showPointsPopup);

        // Log only when visibility changes
        if (this.state.isVisible !== shouldBeVisible) {
            console.log("PointsToUse: Visibility changing from", this.state.isVisible, "to", shouldBeVisible);
            console.log("PointsToUse: loyaltyCardScanned:", order.loyaltyCardScanned);
            console.log("PointsToUse: showPointsPopup:", order.showPointsPopup);
            console.log("PointsToUse: availablePoints:", order.availablePoints);
        }

        // Always update state when needed
        if (shouldBeVisible) {
            const newAvailable = order.getAvailablePoints ? order.getAvailablePoints() : order.availablePoints || 0;
            const newToUse = order.getPointsToUse ? order.getPointsToUse() : order.pointsToUse || 0;

            // 🔥 إصلاح: تحديث البيانات في الوقت الفعلي
            const oldAvailable = this.state.availablePoints;
            const oldToUse = this.state.pointsToUse;

            this.state.isVisible = true;
            this.state.availablePoints = newAvailable;
            this.state.pointsToUse = newToUse;

            // Log only when values actually change
            if (oldAvailable !== newAvailable || oldToUse !== newToUse) {
                console.log(`PointsToUse: FIXED - State updated: available: ${oldAvailable} → ${newAvailable}, toUse: ${oldToUse} → ${newToUse}, remaining: ${newAvailable - newToUse}`);
            }

            if (this.state.isVisible !== shouldBeVisible) {
                console.log("PointsToUse: Popup should now be visible with", newAvailable, "points");
            }
        } else {
            if (this.state.isVisible) {
                console.log("PointsToUse: Hiding popup");
                this.state.isVisible = false;
                this.state.availablePoints = 0;
                this.state.pointsToUse = 0;
            }
        }
    }

    onPointsChange(event) {
        console.log("PointsToUse: Points input changed");

        const value = parseInt(event.target.value) || 0;
        const order = this.pos.get_order();

        console.log("PointsToUse: New value entered:", value);
        console.log("PointsToUse: Available points:", this.state.availablePoints);

        if (!order) {
            console.error("PointsToUse: No order found for points change");
            return;
        }

        // Validate and set points
        if (value < 0) {
            console.log("PointsToUse: Negative value entered, rejecting");
            this.notification.add("Points cannot be negative", {
                type: "danger",
                sticky: false,
            });
            event.target.value = this.state.pointsToUse;
            return;
        }

        if (value > this.state.availablePoints) {
            console.log("PointsToUse: Value exceeds available points, capping to max");
            this.notification.add(
                `Cannot use more than ${this.state.availablePoints} available points`,
                {
                    type: "warning",
                    sticky: false,
                }
            );
            event.target.value = this.state.availablePoints;
            this.state.pointsToUse = this.state.availablePoints;
            if (order.setPointsToUse) {
                order.setPointsToUse(this.state.availablePoints);
            } else {
                order.pointsToUse = this.state.availablePoints;
            }
            return;
        }

        console.log("PointsToUse: Setting points to use:", value);
        this.state.pointsToUse = value;

        if (order.setPointsToUse) {
            order.setPointsToUse(value);
        } else {
            order.pointsToUse = value;
        }

        console.log("PointsToUse: Points to use updated successfully:", value);
    }

    onUseAllPoints() {
        console.log("PointsToUse: Use All button clicked");

        const order = this.pos.get_order();
        if (order) {
            console.log("PointsToUse: Using all points:", this.state.availablePoints);

            this.state.pointsToUse = this.state.availablePoints;
            if (order.setPointsToUse) {
                order.setPointsToUse(this.state.availablePoints);
            } else {
                order.pointsToUse = this.state.availablePoints;
            }

            this.notification.add(
                `Using all ${this.state.availablePoints} available points`,
                {
                    type: "success",
                    sticky: false,
                }
            );
        } else {
            console.error("PointsToUse: No order found for use all");
        }
    }

    onClearPoints() {
        console.log("PointsToUse: Clear button clicked");

        const order = this.pos.get_order();
        if (order) {
            console.log("PointsToUse: Clearing points");

            this.state.pointsToUse = 0;
            this.state.appliedPoints = 0;
            if (order.setPointsToUse) {
                order.setPointsToUse(0);
            } else {
                order.pointsToUse = 0;
            }

            // Remove any existing loyalty discount lines using native method
            if (order.removeLoyaltyDiscountLines) {
                order.removeLoyaltyDiscountLines();
            }

            // 🔥 إصلاح: إعادة تعيين البيانات بعد المسح
            this.state.appliedPoints = 0;

            // Force UI update
            this.updateState();

            this.notification.add("Points cleared", {
                type: "info",
                sticky: false,
            });
        } else {
            console.error("PointsToUse: No order found for clear");
        }
    }

    onClose() {
        console.log("PointsToUse: Close button clicked");

        // Hide the component
        this.state.isVisible = false;

        // Update order state to hide popup
        const order = this.pos.get_order();
        if (order) {
            order.showPointsPopup = false;
        }

        // Optional: Show confirmation if points were applied
        if (this.state.appliedPoints > 0) {
            this.notification.add(
                `${this.state.appliedPoints} points applied successfully. Component closed.`,
                {
                    type: "success",
                    sticky: false,
                }
            );
        }

        console.log("PointsToUse: Component hidden");
    }

    async onApplyPoints() {
        console.log("PointsToUse: Apply Points button clicked");

        const order = this.pos.get_order();
        if (!order) {
            console.error("PointsToUse: No order found");
            return;
        }

        const pointsToApply = this.state.pointsToUse;

        if (pointsToApply <= 0) {
            this.notification.add("Please enter points to apply", {
                type: "warning",
                sticky: false,
            });
            return;
        }

        if (pointsToApply > this.state.availablePoints) {
            this.notification.add(
                `Cannot apply more than ${this.state.availablePoints} available points`,
                {
                    type: "danger",
                    sticky: false,
                }
            );
            return;
        }

        try {
            this.state.isApplying = true;
            console.log(`PointsToUse: Applying ${pointsToApply} points to order`);

            // Use native Odoo method to apply loyalty points
            if (order.applyLoyaltyPoints) {
                const result = await order.applyLoyaltyPoints(pointsToApply);

                if (result.success) {
                    // 🔥 إصلاح فوري لمشكلة إعادة حساب الخصومات
                    setTimeout(() => {
                        const expectedDiscount = result.appliedRewards?.[0]?.value || 0;
                        if (expectedDiscount > 0) {
                            const rewardLines = order.get_orderlines().filter(line =>
                                line.is_reward_line &&
                                line.coupon_id === order.loyaltyCardData?.card_id
                            );
                            rewardLines.forEach(line => {
                                const expectedPrice = -expectedDiscount;
                                if (Math.abs(line.price - expectedPrice) > 0.01) {
                                    console.log("🔧 DISCOUNT FIX: Correcting discount from", line.price, "to", expectedPrice);
                                    line.set_unit_price(expectedPrice);
                                    console.log("🔧 DISCOUNT FIX: Discount value corrected successfully");
                                }
                            });
                        }

                        // 🔥🔥🔥 تشغيل الفانكشن هنا بعد تصحيح الخصم
                        console.log("🚀🚀🚀 NOW calling calculateAndUpdateLoyaltyPoints...");
                        try {
                            this.calculateAndUpdateLoyaltyPoints();
                            console.log("✅✅✅ calculateAndUpdateLoyaltyPoints completed successfully");
                        } catch (err) {
                            console.error("❌❌❌ Error in calculateAndUpdateLoyaltyPoints:", err);
                            console.error("❌ Stack:", err.stack);
                        }
                    }, 1000);

                    // 🔥 إصلاح: حفظ نتيجة النظام الداخلي لاستخدامها في العرض
                    order.loyaltyApplicationResult = result;

                    // 🔥 إصلاح: تحديث البيانات بعد التطبيق الناجح
                    this.state.appliedPoints = result.totalPointsUsed || pointsToApply;

                    // Force state update with correct values
                    const totalUsed = result.totalPointsUsed || pointsToApply;

                    console.log("PointsToUse: ULTRA-FIXED - Saving result and updating state:", {
                        totalPointsUsed: totalUsed,
                        remainingPoints: result.remainingPoints,
                        totalValue: result.appliedRewards?.[0]?.value || 0,
                        applications: result.appliedRewards?.[0]?.applications || 0
                    });

                    // Update order's points to use to reflect actual usage
                    if (order.setPointsToUse) {
                        order.setPointsToUse(totalUsed);
                    } else {
                        order.pointsToUse = totalUsed;
                    }
                    this.state.pointsToUse = totalUsed;

                    // Show success notification with actual values
                    const totalValue = result.appliedRewards?.[0]?.value || 0;
                    this.notification.add(
                        `Applied ${totalUsed} points successfully! Discount: ${totalValue.toFixed(2)} ${this.pos.currency?.symbol || 'SR'}`,
                        {
                            type: "success",
                            sticky: false,
                        }
                    );

                    console.log("PointsToUse: ULTRA-FIXED - Points successfully applied using native method");

                    // Force UI update
                    this.updateState();

                    // Close the popup after successful application
                    setTimeout(() => {
                        this.onClose();
                    }, 2000); // زودت الوقت لـ 2 ثانية
                } else {
                    // Show error from the native method
                    this.notification.add(
                        result.error || "Failed to apply points",
                        {
                            type: "danger",
                            sticky: false,
                        }
                    );
                    console.error("PointsToUse: Failed to apply points:", result.error);
                }
            } else {
                // If native method not available, show error
                console.error("PointsToUse: Native applyLoyaltyPoints method not available");
                this.notification.add(
                    "System error: Cannot apply loyalty points",
                    {
                        type: "danger",
                        sticky: false,
                    }
                );
            }

        } catch (error) {
            console.error("PointsToUse: Error applying points:", error);
            this.notification.add(
                "Error applying points. Please try again.",
                {
                    type: "danger",
                    sticky: false,
                }
            );
        } finally {
            this.state.isApplying = false;
        }
    }

    // 🔥🔥🔥 الفانكشن الجديدة: حساب وتحديث نقاط الولاء
    calculateAndUpdateLoyaltyPoints() {
        console.log("💎".repeat(80));
        console.log("💎 LoyaltyCardBarcode: calculateOdooPoints FUNCTION STARTED");
        console.log("💎".repeat(80));

        const order = this.pos.get_order();

        if (!order || !order.loyaltyCardData) {
            console.log("⚠️ No order or loyalty card data found");
            return { currentPoints: 0, pointsUsed: 0, pointsToEarn: 0 };
        }

        const programId = order.loyaltyCardData.program_id;
        const vipProgram = this.pos.programs.find(p => p.id === programId);

        if (!vipProgram) {
            console.log("⚠️ VIP Program not found");
            return { currentPoints: 0, pointsUsed: 0, pointsToEarn: 0 };
        }

        // 1. Current points from loyalty card
        const currentPoints = order.availablePoints || 0;
        console.log("📍 Step 1 - Current Points:", currentPoints);

        // 2. Points used (from discount)
        const pointsUsed = order.pointsToUse || 0;
        console.log("📍 Step 2 - Points Used:", pointsUsed);

        // 3. Points to earn
        let pointsToEarn = 0;
        const orderLines = order.get_orderlines().filter(line =>
            !line.refunded_orderline_id && !line.comboParent && !line.is_reward_line
        );

        console.log("📍 Step 3 - Calculating Points to Earn...");
        console.log("📍 Order lines count:", orderLines.length);
        console.log("📍 VIP Program rules:", vipProgram.rules);

        for (const rule of vipProgram.rules) {
            let orderedProductPaid = 0;
            let totalProductQty = 0;

            orderLines.forEach(line => {
                orderedProductPaid += line.get_price_with_tax();
                totalProductQty += line.get_quantity();
            });

            console.log(`📍 Rule processing:`, {
                rule_id: rule.id,
                minimum_amount: rule.minimum_amount,
                minimum_qty: rule.minimum_qty,
                reward_point_mode: rule.reward_point_mode,
                reward_point_amount: rule.reward_point_amount,
                orderedProductPaid: orderedProductPaid,
                totalProductQty: totalProductQty
            });

            if (orderedProductPaid < rule.minimum_amount || totalProductQty < rule.minimum_qty) {
                console.log(`⚠️ Rule skipped - minimum requirements not met`);
                continue;
            }

            if (rule.reward_point_mode === "order") {
                pointsToEarn += rule.reward_point_amount;
                console.log(`✅ Order mode - Added ${rule.reward_point_amount} points`);
            } else if (rule.reward_point_mode === "money") {
                const earnedPoints = Math.round(rule.reward_point_amount * orderedProductPaid * 100) / 100;
                pointsToEarn += earnedPoints;
                console.log(`✅ Money mode - Added ${earnedPoints} points`);
            } else if (rule.reward_point_mode === "unit") {
                const earnedPoints = rule.reward_point_amount * totalProductQty;
                pointsToEarn += earnedPoints;
                console.log(`✅ Unit mode - Added ${earnedPoints} points`);
            }
        }

        console.log("📍 Step 3 Complete - Total Points to Earn:", pointsToEarn);

        const result = {
            currentPoints,
            pointsUsed,
            pointsToEarn,
            finalBalance: currentPoints - pointsUsed + pointsToEarn
        };

        console.log("🎉".repeat(80));
        console.log("🎉 calculateOdooPoints RESULT:");
        console.log("Current Points:", result.currentPoints);
        console.log("Points Used:", result.pointsUsed);
        console.log("Points to Earn:", result.pointsToEarn);
        console.log("Final Balance:", result.finalBalance);
        console.log("🎉".repeat(80));

        // ✨ تحديث الـ UI - الطريقة الصحيحة
        if (!order._loyaltyPoints) {
            order._loyaltyPoints = {};
        }

        order._loyaltyPoints[programId] = {
            couponId: order.loyaltyCardData.coupon_id,
            points: {
                name: vipProgram.name,
                balance: currentPoints,
                won: pointsToEarn,
                spent: pointsUsed,
                total: result.finalBalance
            }
        };

        console.log("✅ Updated order._loyaltyPoints:", order._loyaltyPoints);

        // 🔥 إجبار الـ Component على إعادة الرسم
        try {
            // 1. نلاقي الـ ProductScreen component
            const productScreen = document.querySelector('.product-screen');
            if (productScreen && productScreen.__owl__) {
                const component = productScreen.__owl__.component;
                if (component && component.render) {
                    component.render(true);
                    console.log("✅ ProductScreen re-rendered successfully!");
                }
            }

            // 2. أو نستخدم الـ reactive system في Odoo
            if (order.uiState) {
                order.uiState.screen = 'ProductScreen';
            }

            // 3. أو نجبر الـ root component على التحديث
            const rootComponent = document.querySelector('.pos');
            if (rootComponent && rootComponent.__owl__) {
                const root = rootComponent.__owl__.component;
                if (root && root.render) {
                    root.render(true);
                    console.log("✅ Root component re-rendered!");
                }
            }

            console.log("✅ UI update completed!");

        } catch (e) {
            console.log("⚠️ UI update error:", e.message);
        }

        // 5. الحل الأخير: إجبار DOM update
        setTimeout(() => {
            const loyaltyElements = document.querySelectorAll('.loyalty-points-balance .value, .loyalty-points-won .value, .loyalty-points-spent .value, .loyalty-points-total .value');

            if (loyaltyElements.length > 0) {
                loyaltyElements[0].textContent = currentPoints;
                if (loyaltyElements[1]) loyaltyElements[1].textContent = `+${pointsToEarn}`;
                if (loyaltyElements[2]) loyaltyElements[2].textContent = `-${pointsUsed}`;
                if (loyaltyElements[3]) loyaltyElements[3].textContent = result.finalBalance;
                console.log("✅ DOM updated directly!");
            } else {
                console.log("⚠️ Loyalty elements not found in DOM");
            }
        }, 100);

        return result;
    }

    calculateDiscount() {
        // 🔥 إصلاح نهائي: استخدام نتائج النظام الداخلي بدلاً من عد السطور
        const order = this.pos.get_order();
        if (!order) return 0;

        // 🎯 الطريقة الصحيحة: استخدام النتائج من النظام الداخلي
        if (this.state.appliedPoints > 0 && order.loyaltyApplicationResult) {
            const result = order.loyaltyApplicationResult;
            const totalValue = result.appliedRewards?.[0]?.value || 0;

            console.log("PointsToUse: ULTRA-FIXED - Using internal system results:", {
                appliedPoints: this.state.appliedPoints,
                systemValue: totalValue,
                applications: result.appliedRewards?.[0]?.applications || 0
            });

            return totalValue;
        }

        // 🔍 Fallback: البحث في سطور الخصم
        let totalDiscount = 0;
        const rewardLines = order.get_orderlines().filter(line => {
            return line.is_reward_line && line.coupon_id === order.loyaltyCardData?.card_id;
        });

        console.log("PointsToUse: ULTRA-FIXED - Found reward lines:", rewardLines.length);

        // 🔥 تحسين: حساب صحيح للخصم بناءً على عدد النقاط المطبقة
        for (const line of rewardLines) {
            const lineDiscount = Math.abs(line.get_price_with_tax());
            totalDiscount += lineDiscount;
            console.log(`PointsToUse: ULTRA-FIXED - Line discount: ${lineDiscount}, Total so far: ${totalDiscount}`);
        }

        // 🎯 إذا كان لدينا نقاط مطبقة لكن لا توجد سطور خصم، احسب القيمة يدوياً
        if (this.state.appliedPoints > 0 && totalDiscount === 0) {
            // كل نقطة = 1% خصم من سعر الطلب
            const orderTotal = order.get_total_with_tax();
            const discountPerPoint = orderTotal * 0.01; // 1% per point
            totalDiscount = this.state.appliedPoints * discountPerPoint;

            console.log("PointsToUse: ULTRA-FIXED - Manual calculation:", {
                orderTotal: orderTotal,
                appliedPoints: this.state.appliedPoints,
                discountPerPoint: discountPerPoint,
                totalDiscount: totalDiscount
            });
        }

        console.log("PointsToUse: ULTRA-FIXED - Final total discount:", totalDiscount);

        return totalDiscount;
    }

    get displayInfo() {
        const order = this.pos.get_order();
        const currency = this.pos.currency || { symbol: 'SR' };

        const totalDiscount = this.calculateDiscount();
        const actualPointsUsed = this.state.appliedPoints || 0;

        const info = {
            available: this.state.availablePoints,
            toUse: this.state.pointsToUse,
            remaining: this.state.availablePoints - (actualPointsUsed || this.state.pointsToUse),
            discount: totalDiscount.toFixed(2),
            currencySymbol: currency.symbol,
            actualUsed: actualPointsUsed
        };

        console.log("PointsToUse: FIXED - Display info with corrected calculations:", info);

        return info;
    }
}
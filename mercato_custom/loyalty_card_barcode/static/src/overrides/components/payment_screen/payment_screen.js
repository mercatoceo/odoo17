/** @odoo-module **/
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";
import { patch } from "@web/core/utils/patch";

patch(PaymentScreen.prototype, {
    
    /**
     * Override the validateOrder method to calculate Odoo points before validation
     */
    async validateOrder(isForceValidate) {
        console.log("🎯=".repeat(80));
        console.log("🎯 LoyaltyCardBarcode: validateOrder TRIGGERED - About to calculate points");
        console.log("🎯=".repeat(80));
        
        const order = window.posmodel.get_order();

        // Check if this is a refund order first
        console.log("🔍 Checking if this is a refund order...");
        const refundResult = await this.calculateRefundLoyaltyPoints();

        console.log("🔍 Refund check result:", refundResult);

        if (refundResult && refundResult.isRefund) {
            // This is a refund order - update card with deducted points
            console.log("🔄 Refund detected - updating card points to:", refundResult.finalBalance);
            await this.updateLoyaltyCardPoints(refundResult.finalBalance, refundResult.cardId);
        } else {
            // Normal order - calculate and add points
            console.log("✅ Normal order - calculating points to add");
            const pointsResult = this.calculateOdooPoints();

            if (pointsResult && pointsResult.finalBalance !== undefined) {
                const cardId = order.loyaltyCardData?.card_id;
                await this.updateLoyaltyCardPoints(pointsResult.finalBalance, cardId);
            }
        }

        // Call the original validateOrder method
        return await super.validateOrder(isForceValidate);
    },

    /**
     * Calculate Odoo loyalty points as requested
     * This function will be executed when Validate button is pressed
     */
    calculateOdooPoints() {
        console.log("💎=".repeat(80));
        console.log("💎 LoyaltyCardBarcode: calculateOdooPoints FUNCTION STARTED");
        console.log("💎=".repeat(80));

        const order = window.posmodel.get_order();

        if (!order || !order.loyaltyCardData) {
            console.log("⚠️ No order or loyalty card data found");
            const result = { currentPoints: 0, pointsUsed: 0, pointsToEarn: 0 };
            console.log("📊 Result:", result);
            return result;
        }

        const programId = order.loyaltyCardData.program_id;
        const vipProgram = window.posmodel.programs.find(p => p.id === programId);

        if (!vipProgram) {
            console.log("⚠️ VIP Program not found");
            const result = { currentPoints: 0, pointsUsed: 0, pointsToEarn: 0 };
            console.log("📊 Result:", result);
            return result;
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

        console.log("🎉=".repeat(80));
        console.log("🎉 calculateOdooPoints RESULT:");
        console.log("Current Points:", result.currentPoints);
        console.log("Points Used:", result.pointsUsed);
        console.log("Points to Earn:", result.pointsToEarn);
        console.log("Final Balance:", result.finalBalance);
        console.log("🎉=".repeat(80));

        return result;
    },

    /**
     * Calculate and deduct loyalty points for refund orders
     */
    async calculateRefundLoyaltyPoints() {
        console.log("🔄=".repeat(80));
        console.log("🔄 LoyaltyCardBarcode: calculateRefundLoyaltyPoints STARTED");
        console.log("🔄=".repeat(80));

        const order = window.posmodel.get_order();

        if (!order) {
            console.log("⚠️ No order found");
            return { isRefund: false, pointsToDeduct: 0 };
        }

        // 1️⃣ Check if this is a refund order
        const orderLines = order.get_orderlines();
        const refundedLines = orderLines.filter(line => line.refunded_orderline_id);

        const isRefundOrder = refundedLines.length > 0;

        console.log("📋 Order Info:");
        console.log("   - Total Lines:", orderLines.length);
        console.log("   - Refunded Lines:", refundedLines.length);
        console.log("   - Is Refund Order:", isRefundOrder);
        console.log("");

        if (!isRefundOrder) {
            console.log("✅ This is NOT a refund order - no points to deduct");
            console.log("🔄=".repeat(80));
            return { isRefund: false, pointsToDeduct: 0 };
        }

        // Calculate CURRENT refund amount
        let currentRefundAmount = 0;
        for (const line of refundedLines) {
            currentRefundAmount += line.get_price_with_tax();
        }

        console.log("📝 Current Refund Amount:", currentRefundAmount, "(absolute:", Math.abs(currentRefundAmount) + ")");
        console.log("");

        // Fetch Original Order Data
        let originalOrderData = null;
        let allRefundsTotal = 0;
        let originalOrderPartnerId = null;

        console.log("🔍=".repeat(80));
        console.log("🔍 FETCHING ORIGINAL ORDER DATA");
        console.log("🔍=".repeat(80));

        try {
            const originalOrderLineId = refundedLines[0].refunded_orderline_id;
            console.log("📝 Original Order Line ID:", originalOrderLineId);

            const lineResult = await this.env.services.orm.call(
                'pos.order.line',
                'read',
                [[originalOrderLineId], ['order_id']]
            );

            if (lineResult && lineResult[0] && lineResult[0].order_id) {
                const originalOrderId = lineResult[0].order_id[0];
                console.log("📦 Original Order ID:", originalOrderId);

                const orderData = await this.env.services.orm.call(
                    'pos.order',
                    'read',
                    [[originalOrderId], ['amount_total', 'amount_paid', 'name', 'amount_tax', 'partner_id']]
                );

                if (orderData && orderData[0]) {
                    originalOrderData = orderData[0];
                    originalOrderPartnerId = originalOrderData.partner_id ? originalOrderData.partner_id[0] : null;

                    console.log("");
                    console.log("✅ ORIGINAL ORDER DATA:");
                    console.log("   📝 Order Name:", originalOrderData.name);
                    console.log("   💰 Amount Total:", originalOrderData.amount_total);
                    console.log("   ✔️  Amount Paid:", originalOrderData.amount_paid);
                    console.log("   💵 Amount Tax:", originalOrderData.amount_tax);
                    console.log("   👤 Partner ID:", originalOrderPartnerId);

                    // Fetch previous refunds
                    console.log("");
                    console.log("🔍 Searching for PREVIOUS refunds on this order...");

                    const allOriginalLineIds = await this.env.services.orm.call(
                        'pos.order.line',
                        'search',
                        [[['order_id', '=', originalOrderId]]]
                    );

                    console.log("📋 Original order has", allOriginalLineIds.length, "lines");

                    const allRefundedLines = await this.env.services.orm.call(
                        'pos.order.line',
                        'search_read',
                        [[['refunded_orderline_id', 'in', allOriginalLineIds]], ['order_id', 'price_subtotal_incl', 'qty']]
                    );

                    console.log("🔍 Found", allRefundedLines.length, "previous refunded lines");

                    if (allRefundedLines.length > 0) {
                        const refundOrderIds = [...new Set(allRefundedLines.map(line => line.order_id[0]))];

                        console.log("📦 Found", refundOrderIds.length, "previous refund orders");

                        const refundOrders = await this.env.services.orm.call(
                            'pos.order',
                            'read',
                            [refundOrderIds, ['name', 'amount_total', 'date_order']]
                        );

                        console.log("");
                        console.log("💸 PREVIOUS REFUNDS:");

                        for (const refundOrder of refundOrders) {
                            allRefundsTotal += refundOrder.amount_total;
                            console.log(`   📝 ${refundOrder.name}: ${refundOrder.amount_total}`);
                        }
                    } else {
                        console.log("   ℹ️ No previous refunds found");
                    }

                    // ADD CURRENT REFUND TO TOTAL
                    const totalWithCurrentRefund = allRefundsTotal + currentRefundAmount;

                    console.log("");
                    console.log("💸=".repeat(80));
                    console.log("💸 REFUNDS SUMMARY:");
                    console.log("💸=".repeat(80));
                    console.log("   📊 Previous Refunds Total:", allRefundsTotal);
                    console.log("   📊 Current Refund Amount:", currentRefundAmount);
                    console.log("   ═══════════════════════════════");
                    console.log("   💸 TOTAL ALL Refunds:", totalWithCurrentRefund);
                    console.log("   💸 TOTAL ALL Refunds (absolute):", Math.abs(totalWithCurrentRefund));
                    console.log("   📈 Original Order Total:", originalOrderData.amount_total);
                    console.log("   📉 Order After ALL Refunds:", originalOrderData.amount_total + totalWithCurrentRefund);
                    console.log("   💯 Total Refund Percentage:", Math.abs((totalWithCurrentRefund / originalOrderData.amount_total) * 100).toFixed(2) + "%");
                    console.log("   ═══════════════════════════════");
                    console.log("💸=".repeat(80));

                    allRefundsTotal = totalWithCurrentRefund;
                }
            }
        } catch (error) {
            console.error("❌ Error fetching original order:", error);
        }

        console.log("🔍=".repeat(80));
        console.log("");

        // 🆕🆕🆕 Get loyalty card from partner (even if no barcode was scanned)
        let loyaltyCard = null;
        let cardId = null;
        let programId = null;
        let currentCardPoints = 0;

        console.log("💳=".repeat(80));
        console.log("💳 SEARCHING FOR LOYALTY CARD");
        console.log("💳=".repeat(80));

        // First, try to get from order's loyalty card data
        if (order.loyaltyCardData) {
            cardId = order.loyaltyCardData.card_id;
            programId = order.loyaltyCardData.program_id;
            currentCardPoints = order.loyaltyCardData.points || 0;
            console.log("✅ Found loyalty card from order data:");
            console.log("   - Card ID:", cardId);
            console.log("   - Program ID:", programId);
            console.log("   - Current Points:", currentCardPoints);
        } else {
            // If no loyalty card in order, try to find it from partner
            console.log("ℹ️  No loyalty card in order, searching by partner...");

            // Get partner from current order or original order
            const partnerId = order.get_partner()?.id || originalOrderPartnerId;

            if (!partnerId) {
                console.log("⚠️ No partner found in order");
                console.log("💳=".repeat(80));
                return { isRefund: true, pointsToDeduct: 0, error: "No partner found" };
            }

            console.log("👤 Partner ID:", partnerId);

            try {
                // Search for loyalty card by partner
                const loyaltyCards = await this.env.services.orm.call(
                    'loyalty.card',
                    'search_read',
                    [[['partner_id', '=', partnerId]], ['id', 'code', 'points', 'program_id', 'partner_id']]
                );

                if (loyaltyCards && loyaltyCards.length > 0) {
                    loyaltyCard = loyaltyCards[0]; // Take first card
                    cardId = loyaltyCard.id;
                    programId = loyaltyCard.program_id[0];
                    currentCardPoints = loyaltyCard.points || 0;

                    console.log("✅ Found loyalty card from partner:");
                    console.log("   - Card ID:", cardId);
                    console.log("   - Code:", loyaltyCard.code);
                    console.log("   - Program ID:", programId);
                    console.log("   - Current Points:", currentCardPoints);
                    console.log("   - Partner ID:", loyaltyCard.partner_id[1]);
                } else {
                    console.log("⚠️ No loyalty card found for partner:", partnerId);
                    console.log("💳=".repeat(80));
                    return { isRefund: true, pointsToDeduct: 0, error: "No loyalty card for partner" };
                }
            } catch (error) {
                console.error("❌ Error searching loyalty card:", error);
                console.log("💳=".repeat(80));
                return { isRefund: true, pointsToDeduct: 0, error: "Error searching card" };
            }
        }

        console.log("💳=".repeat(80));
        console.log("");

        if (!cardId || !programId) {
            console.log("⚠️ No valid loyalty card found");
            console.log("🔄=".repeat(80));
            return { isRefund: true, pointsToDeduct: 0, error: "No valid card" };
        }

        // 3️⃣ Get program and rules
        const program = window.posmodel.program_by_id[programId];

        if (!program) {
            console.error("❌ Program not found:", programId);
            console.log("🔄=".repeat(80));
            return { isRefund: true, pointsToDeduct: 0, error: "Program not found" };
        }

        console.log("🎯 Program Info:");
        console.log("   - Name:", program.name);
        console.log("   - Type:", program.program_type);
        console.log("   - Rules Count:", program.rules?.length || 0);
        console.log("");

        const rules = program.rules || [];

        console.log("📜=".repeat(80));
        console.log("📜 PROGRAM RULES DETAILS:");
        console.log("📜=".repeat(80));

        for (const rule of rules) {
            console.log(`📍 Rule #${rule.id}:`, {
                rule_id: rule.id,
                name: rule.name || 'N/A',
                minimum_amount: rule.minimum_amount,
                minimum_qty: rule.minimum_qty,
                reward_point_mode: rule.reward_point_mode,
                reward_point_amount: rule.reward_point_amount
            });
        }

        console.log("📜=".repeat(80));
        console.log("");

        // 🔥🔥🔥 CRITICAL CHECK: Does order after all refunds still meet minimum?
        let pointsToDeduct = 0;
        let shouldDeleteAllPoints = false;
        let originalOrderPoints = 0;
        let remainingPointsFromOriginalOrder = 0;

        if (originalOrderData) {
            const orderAfterAllRefunds = originalOrderData.amount_total + allRefundsTotal;

            console.log("🚨=".repeat(80));
            console.log("🚨 CRITICAL VALIDATION CHECK:");
            console.log("🚨=".repeat(80));
            console.log(`   📈 Original Order Total: ${originalOrderData.amount_total}`);
            console.log(`   💸 ALL Refunds Total (including current): ${allRefundsTotal}`);
            console.log(`   📉 Order After ALL Refunds: ${orderAfterAllRefunds}`);
            console.log("");

            // Check each rule
            for (const rule of rules) {
                const meetsMinAmountOriginal = originalOrderData.amount_total >= rule.minimum_amount;
                const meetsMinAmountAfterAllRefunds = orderAfterAllRefunds >= rule.minimum_amount;

                console.log(`   🔍 Checking Rule #${rule.id}:`);
                console.log(`      📏 Minimum Required: ${rule.minimum_amount}`);
                console.log(`      ✅ Original Order (${originalOrderData.amount_total}): ${meetsMinAmountOriginal ? '✅ PASS' : '❌ FAIL'}`);
                console.log(`      📊 After All Refunds (${orderAfterAllRefunds}): ${meetsMinAmountAfterAllRefunds ? '✅ PASS' : '❌ FAIL'}`);
                console.log("");

                // Calculate how many points the ORIGINAL order gave
                if (rule.reward_point_mode === "order") {
                    originalOrderPoints = rule.reward_point_amount;
                    console.log(`   💎 Original Order Points (Order Mode): ${originalOrderPoints} points`);

                } else if (rule.reward_point_mode === "money") {
                    originalOrderPoints = Math.floor(rule.reward_point_amount * originalOrderData.amount_total);
                    console.log(`   💎 Original Order Points (Money Mode): ${rule.reward_point_amount} × ${originalOrderData.amount_total} = ${originalOrderPoints} points`);

                } else if (rule.reward_point_mode === "unit") {
                    console.log(`   ⚠️  Unit Mode: Cannot calculate without original quantities`);
                }

                // 🔥🔥🔥 Calculate REMAINING points from this original order
                // We need to know how many points were already deducted in previous refunds
                const previousRefundsAmount = allRefundsTotal - currentRefundAmount; // Previous refunds only (without current)
                const previousRefundsPoints = Math.floor(Math.abs(previousRefundsAmount) * rule.reward_point_amount);

                remainingPointsFromOriginalOrder = originalOrderPoints - previousRefundsPoints;

                console.log(`   📊 Points Breakdown:`);
                console.log(`      💎 Total Points from Original Order: ${originalOrderPoints}`);
                console.log(`      💸 Previous Refunds Amount: ${previousRefundsAmount}`);
                console.log(`      ❌ Points Already Deducted: ${previousRefundsPoints}`);
                console.log(`      ✅ Remaining Points from Original Order: ${remainingPointsFromOriginalOrder}`);
                console.log("");

                // 🔥🔥🔥 IF order met minimum originally but doesn't anymore
                if (meetsMinAmountOriginal && !meetsMinAmountAfterAllRefunds) {
                    shouldDeleteAllPoints = true;

                    console.log("   🚨🚨🚨 CRITICAL ALERT! 🚨🚨🚨");
                    console.log("   ═══════════════════════════════════════════");
                    console.log(`   ⚠️  Order NO LONGER meets minimum requirement!`);
                    console.log(`   ⚠️  Original order was: ${originalOrderData.amount_total}`);
                    console.log(`   ⚠️  Minimum required: ${rule.minimum_amount}`);
                    console.log(`   ⚠️  After ALL refunds: ${orderAfterAllRefunds}`);
                    console.log(`   ⚠️  Difference: ${orderAfterAllRefunds - rule.minimum_amount} (SHORT by ${rule.minimum_amount - orderAfterAllRefunds})`);
                    console.log("   ═══════════════════════════════════════════");
                    console.log("");
                    console.log("   🔥🔥🔥 ACTION REQUIRED:");
                    console.log(`   ❌ ALL REMAINING ${remainingPointsFromOriginalOrder} points from original order MUST BE DELETED!`);
                    console.log(`   💳 Current Card Points: ${currentCardPoints}`);
                    console.log(`   💰 After Deletion: ${currentCardPoints - remainingPointsFromOriginalOrder}`);
                    console.log("   🔥🔥🔥");
                    console.log("");

                    pointsToDeduct = remainingPointsFromOriginalOrder;
                }
            }

            console.log("🚨=".repeat(80));
            console.log("");
        }

        // If we should delete all remaining points, we're done
        if (shouldDeleteAllPoints) {
            console.log("🧮=".repeat(80));
            console.log("🧮 FINAL RESULT - DELETE ALL REMAINING ORIGINAL POINTS:");
            console.log("🧮=".repeat(80));
            console.log("   📈 Original Order Total:", originalOrderData.amount_total);
            console.log("   💸 Total ALL Refunds:", allRefundsTotal);
            console.log("   📉 Order After ALL Refunds:", originalOrderData.amount_total + allRefundsTotal);
            console.log("   ═══════════════════════════════════════");
            console.log("   💎 Total Points from Original Order:", originalOrderPoints);
            console.log("   ❌ Remaining Points to DELETE:", remainingPointsFromOriginalOrder);
            console.log("   💳 Current Card Points:", currentCardPoints);
            console.log("   💰 Final Card Balance:", currentCardPoints - remainingPointsFromOriginalOrder);
            console.log("   🎫 Card ID:", cardId);
            console.log("   ═══════════════════════════════════════");
            console.log("🧮=".repeat(80));

            return {
                isRefund: true,
                shouldDeleteAllPoints: true,
                pointsToDeduct: remainingPointsFromOriginalOrder,
                currentPoints: currentCardPoints,
                finalBalance: currentCardPoints - remainingPointsFromOriginalOrder,
                cardId: cardId,
                originalOrderTotal: originalOrderData.amount_total,
                allRefundsTotal: allRefundsTotal,
                orderAfterAllRefunds: originalOrderData.amount_total + allRefundsTotal,
                reason: "Order no longer meets minimum requirement after refunds"
            };
        }

        // Otherwise, calculate normal refund points (order still meets minimum)
        console.log("💰=".repeat(80));
        console.log("💰 CALCULATING POINTS FOR CURRENT REFUND:");
        console.log("💰=".repeat(80));
        console.log("   ℹ️ Order still meets minimum requirements after refund");
        console.log("   ℹ️ Only deducting points for refunded items");
        console.log("");

        for (const line of refundedLines) {
            console.log("📝 Processing Refunded Line:");
            console.log("   - Product:", line.product?.display_name);
            console.log("   - Quantity:", line.get_quantity());
            console.log("   - Price with Tax:", line.get_price_with_tax());

            let linePointsDeducted = 0;

            for (const rule of rules) {
                const productApplies = rule.any_product ||
                                      (rule.valid_product_ids &&
                                       rule.valid_product_ids.has(line.product?.id));

                if (!productApplies) {
                    continue;
                }

                let rulePoints = 0;

                if (rule.reward_point_mode === "order") {
                    rulePoints = rule.reward_point_amount;
                    console.log(`   ➕ Order Mode: ${rulePoints} points`);

                } else if (rule.reward_point_mode === "money") {
                    const lineTotal = Math.abs(line.get_price_with_tax());
                    rulePoints = Math.floor(rule.reward_point_amount * lineTotal);
                    console.log(`   ➕ Money Mode: ${rule.reward_point_amount} × ${lineTotal} = ${rulePoints} points`);

                } else if (rule.reward_point_mode === "unit") {
                    const qty = Math.abs(line.get_quantity());
                    rulePoints = rule.reward_point_amount * qty;
                    console.log(`   ➕ Unit Mode: ${rule.reward_point_amount} × ${qty} = ${rulePoints} points`);
                }

                pointsToDeduct += rulePoints;
                linePointsDeducted += rulePoints;
            }

            console.log(`   ✅ Points from this line: ${linePointsDeducted}`);
            console.log("");
        }

        console.log("💰=".repeat(80));
        console.log("");

        console.log("🧮=".repeat(80));
        console.log("🧮 FINAL CALCULATION:");
        console.log("🧮=".repeat(80));
        console.log("   📊 Points to Deduct:", pointsToDeduct);
        console.log("   💳 Current Card Points:", currentCardPoints);
        console.log("   💰 Final Balance:", currentCardPoints - pointsToDeduct);
        console.log("   🎫 Card ID:", cardId);
        console.log("🧮=".repeat(80));

        return {
            isRefund: true,
            shouldDeleteAllPoints: false,
            pointsToDeduct: pointsToDeduct,
            currentPoints: currentCardPoints,
            finalBalance: currentCardPoints - pointsToDeduct,
            cardId: cardId,
            originalOrderTotal: originalOrderData?.amount_total || 0,
            allRefundsTotal: allRefundsTotal,
            orderAfterAllRefunds: originalOrderData ? originalOrderData.amount_total + allRefundsTotal : 0
        };
    },

    /**
     * Update loyalty card points in the database
     * @param {number} finalBalance - The new points balance to set
     * @param {number} cardId - The loyalty card ID (optional, will search if not provided)
     */
    async updateLoyaltyCardPoints(finalBalance, cardId = null) {
        console.log("💳=".repeat(80));
        console.log("💳 LoyaltyCardBarcode: updateLoyaltyCardPoints STARTED");
        console.log("💳 Final Balance to update:", finalBalance);
        console.log("💳 Card ID provided:", cardId);
        console.log("💳=".repeat(80));

        const order = window.posmodel.get_order();

        if (!order) {
            console.log("⚠️ No order found - cannot update");
            return;
        }

        // If no cardId provided, try to get it from order or search by partner
        if (!cardId) {
            if (order.loyaltyCardData && order.loyaltyCardData.card_id) {
                cardId = order.loyaltyCardData.card_id;
                console.log("✅ Got card ID from order loyalty data:", cardId);
            } else {
                // Try to find card by partner
                const partner = order.get_partner();
                if (!partner) {
                    console.log("⚠️ No partner found - cannot find loyalty card");
                    return;
                }

                console.log("🔍 Searching for loyalty card by partner:", partner.id);

                try {
                    const loyaltyCards = await this.env.services.orm.call(
                        'loyalty.card',
                        'search_read',
                        [[['partner_id', '=', partner.id]], ['id']]
                    );

                    if (loyaltyCards && loyaltyCards.length > 0) {
                        cardId = loyaltyCards[0].id;
                        console.log("✅ Found loyalty card:", cardId);
                    } else {
                        console.log("⚠️ No loyalty card found for partner");
                        return;
                    }
                } catch (error) {
                    console.error("❌ Error searching loyalty card:", error);
                    return;
                }
            }
        }

        console.log("💳 Card ID to update:", cardId);

        try {
            console.log("📡 Calling RPC to update loyalty card points...");
            console.log("🔑 Sending permission flag: loyalty_barcode_allow_points_update = true");

            const result = await this.env.services.orm.call(
                'loyalty.card',
                'write',
                [
                    [cardId],
                    { points: finalBalance }
                ],
                {
                    context: {
                        loyalty_barcode_allow_points_update: true
                    }
                }
            );

            console.log("✅ Loyalty card points updated successfully!");
            console.log("✅ RPC Result:", result);
            console.log("✅ Card ID:", cardId);
            console.log("✅ New Points:", finalBalance);

            // Update the order's loyalty card data with new points
            if (order.loyaltyCardData) {
                order.loyaltyCardData.points = finalBalance;
                order.availablePoints = finalBalance;
                console.log("✅ Order loyalty data updated with new points");
            }

            console.log("💳=".repeat(80));

        } catch (error) {
            console.error("❌=".repeat(80));
            console.error("❌ ERROR: Failed to update loyalty card points");
            console.error("❌ Error message:", error.message);
            console.error("❌ Error details:", error);
            console.error("❌ Card ID:", cardId);
            console.error("❌ Final Balance:", finalBalance);
            console.error("❌=".repeat(80));
        }
    }
});
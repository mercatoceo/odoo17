/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { PosStore } from "@point_of_sale/app/store/pos_store";
import { Order } from "@point_of_sale/app/store/models";

console.log("🚫 LOYALTY BARCODE MODULE: Disabling points updates from frontend");

// Patch PosStore to disable loyalty updates
patch(PosStore.prototype, {
    async _processData(loadedData) {
        console.warn("🚫 LOYALTY BARCODE: Processing data with DISABLED points updates");
        
        // Remove any loyalty points data
        if (loadedData.loyalty_card) {
            loadedData.loyalty_card.forEach(card => {
                console.warn(`🚫 Forcing card ${card.id} points to current value (no updates)`);
                // Don't modify points
            });
        }
        
        return super._processData(...arguments);
    },
    
    async _save_to_server(orders, options) {
        console.log("✅ LOYALTY BARCODE: Saving to server - ALLOW new cards, BLOCK existing card updates");
        
        // Filter couponPointChanges: Allow new cards (-1), block existing cards
        orders.forEach(order => {
            if (order.data && order.data.couponPointChanges) {
                const changes = order.data.couponPointChanges;
                const filteredChanges = {};
                
                Object.keys(changes).forEach(couponId => {
                    // Allow coupon_id = -1 (new card creation)
                    if (parseInt(couponId) === -1) {
                        filteredChanges[couponId] = changes[couponId];
                        console.log("✅ Allowing new card creation:", changes[couponId]);
                    } else {
                        console.log("🚫 Blocking points update for existing card:", couponId);
                    }
                });
                
                // Replace with filtered changes
                if (Object.keys(filteredChanges).length > 0) {
                    order.data.couponPointChanges = filteredChanges;
                    console.log("✅ Final couponPointChanges:", filteredChanges);
                } else {
                    delete order.data.couponPointChanges;
                    console.log("🚫 No new cards to create, removed couponPointChanges");
                }
            }
        });
        
        return super._save_to_server(orders, options);
    }
});

// Patch Order to prevent points operations
patch(Order.prototype, {
    _updateRewards() {
        console.log("✅ LOYALTY BARCODE: _updateRewards - PARTIAL MODE (allow new cards, block points updates)");
        
        // Call parent to process rewards and detect new cards
        const result = super._updateRewards(...arguments);
        
        // After parent runs, filter couponPointChanges to allow only new cards
        if (this.couponPointChanges) {
            const changes = this.couponPointChanges;
            const filteredChanges = {};
            
            Object.keys(changes).forEach(couponId => {
                const change = changes[couponId];
                
                // Allow coupon_id = -1 (new card creation)
                if (parseInt(couponId) === -1) {
                    filteredChanges[couponId] = change;
                    console.log("✅ _updateRewards: Allowing new card creation for program:", change.program_id);
                } else {
                    // Block points updates for existing cards
                    console.log("🚫 _updateRewards: Blocking points update for existing card:", couponId);
                }
            });
            
            // Replace with filtered changes
            this.couponPointChanges = filteredChanges;
            console.log("✅ _updateRewards: Final couponPointChanges:", filteredChanges);
        }
        
        return result;
    },
    
    _getPointsChanges() {
        console.warn("🚫 LOYALTY BARCODE: _getPointsChanges returning empty object");
        return {};  // Always return empty changes
    },
    
    export_as_JSON() {
        const json = super.export_as_JSON(...arguments);
        
        // Filter couponPointChanges: Allow new cards (-1), block existing cards
        if (json.couponPointChanges) {
            const changes = json.couponPointChanges;
            const filteredChanges = {};
            
            Object.keys(changes).forEach(couponId => {
                // Allow coupon_id = -1 (new card creation)
                if (parseInt(couponId) === -1) {
                    filteredChanges[couponId] = changes[couponId];
                    console.log("✅ export_as_JSON: Allowing new card creation:", changes[couponId]);
                } else {
                    console.log("🚫 export_as_JSON: Blocking points update for existing card:", couponId);
                }
            });
            
            // Replace with filtered changes
            if (Object.keys(filteredChanges).length > 0) {
                json.couponPointChanges = filteredChanges;
                console.log("✅ export_as_JSON: Final couponPointChanges:", filteredChanges);
            } else {
                delete json.couponPointChanges;
                console.log("🚫 export_as_JSON: No new cards, removed couponPointChanges");
            }
        }
        
        return json;
    },
    
    // Override any method that tries to update points
    _applyReward(reward, coupon_id) {
        console.log("✅ LOYALTY BARCODE: _applyReward - Allow new cards, block existing updates");
        
        // Apply discount lines only, no points update
        const result = super._applyReward(reward, coupon_id);
        
        // Filter couponPointChanges to keep only new cards (-1)
        if (this.couponPointChanges) {
            const changes = this.couponPointChanges;
            const filteredChanges = {};
            
            Object.keys(changes).forEach(key => {
                if (parseInt(key) === -1) {
                    filteredChanges[key] = changes[key];
                    console.log("✅ _applyReward: Keeping new card creation:", key);
                } else {
                    console.log("🚫 _applyReward: Removing points update for existing card:", key);
                }
            });
            
            this.couponPointChanges = filteredChanges;
        }
        
        return result;
    }
});

console.log("✅ LOYALTY BARCODE MODULE: Points update blocking initialized");

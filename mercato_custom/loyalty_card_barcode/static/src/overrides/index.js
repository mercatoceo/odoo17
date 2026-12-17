/** @odoo-module **/

// Import all components and models
import "./models/order";
import "./models/pos_store";

// Import PointsToUse component before ProductScreen
import { PointsToUse } from "./components/points_to_use/points_to_use";

// Import ProductScreen and other components
import "./components/product_screen/product_screen";
import "./components/promo_code_button/promo_code_button";
import "./components/reward_button/reward_button";

// Export PointsToUse for global access
export { PointsToUse };

console.log("LoyaltyCardBarcode: All overrides loaded successfully");

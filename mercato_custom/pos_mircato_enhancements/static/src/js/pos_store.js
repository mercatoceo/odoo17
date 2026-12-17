/** @odoo-module */

import { patch } from "@web/core/utils/patch";
import { PosStore } from "@point_of_sale/app/store/pos_store";

patch(PosStore.prototype, {
    getReceiptHeaderData(order) {
        var res = super.getReceiptHeaderData(order);
        console.log(order)
        console.log('reciept header')

        if (order){
                res.is_refunded_order = order._isRefundOrder()
            }
        return res;
    },

	// openCashControl() {
	// 	// make the function empty so the cash controll popup never opened
	// }
})



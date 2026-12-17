/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";
import { ErrorPopup } from "@point_of_sale/app/errors/popups/error_popup";
import { Order } from "@point_of_sale/app/store/models";

patch(PaymentScreen.prototype, {
    async validateOrder(isForceValidate) {
       console.log("this.currentOrder.is_to_invoice()")
       console.log(this.currentOrder.is_to_invoice())

        if(!this.currentOrder.is_to_invoice()){
                this.popup.add(ErrorPopup, {
                    title: "The Order Must be invoiced",
                    body: "You must invoice the order",
                });
                return false;
        }
        await super.validateOrder(arguments);
    },
})


patch(Order.prototype, {
    set_partner(partner) {
        super.set_partner(partner);
        this.to_invoice=true
    }
})
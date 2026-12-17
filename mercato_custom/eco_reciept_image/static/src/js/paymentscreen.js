/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";
import { useService } from "@web/core/utils/hooks";
import { OrderReceipt } from "@point_of_sale/app/screens/receipt_screen/receipt/order_receipt";
import { OfflineErrorPopup } from "@point_of_sale/app/errors/popups/offline_error_popup";
import {  useState } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";

patch(PaymentScreen, {
    setup() {
        super.setup(...arguments);
        this.renderer = useService("renderer");
        this.ui = useState(useService("ui"));
    },

    components: {
        ...PaymentScreen.components,
        OrderReceipt,
    },

}),

patch(PaymentScreen.prototype, {

    components: {
        ...PaymentScreen.components,
        OrderReceipt,
    },

    setup() {
        this.rpc = useService("rpc");
        super.setup(...arguments);
        this.renderer = useService("renderer");
        this.ui = useState(useService("ui"));
    },

    async afterOrderValidation(suggestToSync = true) {
        console.log("In  afterOrderValidation ")

        const ticketImage = await this.renderer.toJpeg(
            OrderReceipt,
            {
                data: this.pos.get_order().export_for_printing(),
                formatCurrency: this.env.utils.formatCurrency,
            },
            { addClass: "pos-receipt-print" }
        );
        console.log("ticketImage created ")
        console.log(ticketImage)

        const order = this.currentOrder;
        const orderName = order.get_name();
        console.log(orderName)
        console.log("orderName ")

        const order_server_id = this.pos.validated_orders_name_server_id_map[orderName];
        console.log(this.pos.validated_orders_name_server_id_map)
        console.log(order_server_id)

        if (!order_server_id) {
            this.popup.add(OfflineErrorPopup, {
                title: _t("Unsynced order"),
                body: _t(
                    "This order is not yet synced to server. Make sure it is synced then try again."
                ),
            });
            return Promise.reject();
        }
        console.log("will action_save_reciept ")
        console.log(order_server_id)
        
        const response = await fetch("/pos/save_receipt", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                // "X-Requested-With": "XMLHttpRequest",
            },
            body: JSON.stringify({
                jsonrpc: "2.0",
                method: "call",
                params: {
                    order_name:orderName,
                    order_server_id:order_server_id,
                    receipt_image:ticketImage,
                    // model: "pos.order",
                    // method: "action_save_reciept",
                    // args: [[order_server_id], orderName, ticketImage],
                    // kwargs: {},
                },
                id: Math.floor(Math.random() * 1000),
            }),
            // credentials: "include",  // VERY important for auth in Odoo
        });
        console.log("response in send pos")
        console.log(response)
        // await this.rpc("/pos/save_receipt", {
        //     order_name: orderName,
        //     order_server_id: order_server_id,
        //     receipt_image: ticketImage,
        // });
        // await this.orm.call("pos.order", 'action_save_reciept', [
        //     [order_server_id],
        //     orderName,
        //     ticketImage,
        // ]);
        console.log("after action_save_reciept ")
        return await super.afterOrderValidation(...arguments);

    },



    // async afterOrderValidation(suggestToSync = true) {
    //     await super.afterOrderValidation(...arguments);
    //     console.log("afterOrderValidation inherit ")
    //     this.sendPosRecieptToBackEnd()
    // }
})
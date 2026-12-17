/** @odoo-module */

import { ClosePosPopup } from "@point_of_sale/app/navbar/closing_popup/closing_popup";
import { patch } from "@web/core/utils/patch";
patch(ClosePosPopup.prototype, {

    getInitialState() {
        const initialState = super.getInitialState()
        // const initialState = { notes: "", payments: {} };
        if (this.pos.config.cash_control) {
            initialState.payments[this.props.default_cash_details.id] = {
                counted: "0",
            };
        }
        this.props.other_payment_methods.forEach((pm) => {
            initialState.payments[pm.id] = {
                counted: "0",
            };
        });
        console.log("the initial state")
        console.log(initialState)
        return initialState;
    },


    async closeSession() {
        console.log(this.props)
        console.log(this.other_payment_methods)
        const all_payment_bank = this.props.other_payment_methods.filter((pm) => pm.type == "bank")
        all_payment_bank.forEach((pm) =>{
                console.log("pm")
                console.log(pm)
                console.log(pm.id)
                pm.amount = Number(this.state.payments[pm.id].counted)
        })
        console.log("all_payment_bank")
        console.log(all_payment_bank)

        console.log("this.state")
        console.log(this.state)
        const response = await this.orm.call(
            "pos.session",
            "save_bank_payments",
            [this.pos.pos_session.id],
            {
                payment_methods: all_payment_bank
            }
        );

        
        const result = super.closeSession()
        return result;
    }
})
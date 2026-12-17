/** @odoo-module */

import { ClosePosPopup } from "@point_of_sale/app/navbar/closing_popup/closing_popup";
import { patch } from "@web/core/utils/patch";
patch(ClosePosPopup.prototype, {
    async closeSession() {
        // downloading sales report on close session
        console.log("closing session")
        const result = super.closeSession()
        console.log("downloadSalesReport")

        await this.downloadSalesReport()
        return result;
    }
})
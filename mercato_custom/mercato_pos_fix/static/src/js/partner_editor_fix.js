/** @odoo-module **/
import { _t } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { useState } from "@odoo/owl";
import { PartnerDetailsEdit } from "@point_of_sale/app/screens/partner_list/partner_editor/partner_editor";
import { PartnerListScreen } from "@point_of_sale/app/screens/partner_list/partner_list";
import { ErrorPopup } from "@point_of_sale/app/errors/popups/error_popup";

function normalizeSaMobile(value) {
    let d = (value || "").replace(/\D/g, "");
    if (d.startsWith("00")) d = d.slice(2);
    if (d.startsWith("966")) d = d.slice(3);
    if (d.startsWith("0")) d = d.slice(1);
    return d ? "+966" + d : "";
}

patch(PartnerDetailsEdit.prototype, {
    setup() {
        super.setup(...arguments);
        this.saveState = useState({ busy: false });
        // put +966 in the real model value, not only in the DOM
        if (!this.props.partner.id && !this.changes.mobile) {
            this.changes.mobile = "+966";
        }
    },

    async saveChanges() {
        if (this.saveState.busy) {
            return; // ignore double clicks
        }
        const raw = this.changes.mobile !== undefined ? this.changes.mobile : this.props.partner.mobile;
        const mobile = normalizeSaMobile(raw);
        if (!/^\+9665\d{8}$/.test(mobile)) {
            return this.popup.add(ErrorPopup, {
                title: _t("Invalid mobile"),
                body: _t("Enter a Saudi mobile number like 05XXXXXXXX"),
            });
        }
        this.changes.mobile = mobile;
        this.saveState.busy = true;
        try {
            return await super.saveChanges(...arguments);
        } catch (error) {
            this.popup.add(ErrorPopup, {
                title: _t("Customer not saved"),
                body: (error && (error.data?.message || error.message)) || String(error),
            });
        } finally {
            this.saveState.busy = false;
        }
    },
});

patch(PartnerListScreen.prototype, {
    async saveChanges() {
        // block the screen while the server creates the customer,
        // so the cashier sees it is working and cannot click again
        this.env.services.ui.block();
        try {
            return await super.saveChanges(...arguments);
        } finally {
            this.env.services.ui.unblock();
        }
    },
});

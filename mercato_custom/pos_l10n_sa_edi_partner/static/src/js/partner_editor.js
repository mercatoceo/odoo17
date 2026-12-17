/** @odoo-module */

import { PartnerDetailsEdit } from "@point_of_sale/app/screens/partner_list/partner_editor/partner_editor";
import { patch } from "@web/core/utils/patch";

patch(PartnerDetailsEdit.prototype, {
    setup() {
        super.setup(...arguments);
        const partner = this.props.partner || {};
        this.changes.street = partner.street || "1";
        this.changes.l10n_sa_edi_building_number = partner.l10n_sa_edi_building_number || "1";
        this.changes.l10n_sa_edi_plot_identification = partner.l10n_sa_edi_plot_identification || "1";
        this.changes.vat = partner.vat || "";
    },

    isFieldCommercialAndPartnerIsChild(field) {
        const disabledFields = [
            "Street",
            "street",
            "vat",
            "Tax ID",
            "l10n_sa_edi_building_number",
            "l10n_sa_edi_plot_identification",
        ];
        if (disabledFields.includes(field)) {
            return true;
        }
        return super.isFieldCommercialAndPartnerIsChild(...arguments);
    },
});

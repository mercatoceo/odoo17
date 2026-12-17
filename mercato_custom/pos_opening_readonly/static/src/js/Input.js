/** @odoo-module */

import { Input } from "@point_of_sale/app/generic_components/inputs/input/input";
import { patch } from "@web/core/utils/patch";

patch(Input.prototype, {
    props :{
        ...Input.props,
        isReadonly:{ type: Boolean, optional: true },
    },

    defaultProps: {
        ...Input.props,
        isReadonly:false,
     }

})
/** @odoo-module **/

import { registry } from "@web/core/registry";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { Component, useState, onWillUpdateProps } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

export class BarcodeField extends Component {
    static template = "loyalty_card_barcode.BarcodeField";
    static props = {
        ...standardFieldProps,
    };

    setup() {
        this.state = useState({
            value: this.props.value || "",
            isScanning: false,
        });

        this.notification = useService("notification");

        onWillUpdateProps((nextProps) => {
            if (nextProps.value !== this.props.value) {
                this.state.value = nextProps.value || "";
            }
        });
    }

    get formattedBarcode() {
        const barcode = String(this.state.value || "");
        // Format as XXXX-XXXX-XXXX
        if (barcode.length >= 12) {
            return `${barcode.slice(0, 4)}-${barcode.slice(4, 8)}-${barcode.slice(8, 12)}`;
        }
        return barcode;
    }

    get barcodeLines() {
        // Generate simple barcode visualization
        const barcode = String(this.state.value || "").replace(/[^A-Z0-9]/g, '');
        const lines = [];

        for (let i = 0; i < barcode.length; i++) {
            const charCode = barcode.charCodeAt(i);
            // Create pattern based on character code
            const pattern = (charCode % 2 === 0) ? 'thick' : 'thin';
            lines.push({
                id: i,
                pattern: pattern,
                height: 40 + (charCode % 20),
            });
        }

        return lines;
    }

    copyToClipboard() {
        if (this.state.value) {
            navigator.clipboard.writeText(this.state.value).then(() => {
                this.notification.add("Barcode copied to clipboard!", {
                    type: "success",
                    sticky: false,
                    duration: 2000,
                });
            }).catch((err) => {
                console.error("Failed to copy barcode:", err);
                this.notification.add("Failed to copy barcode", {
                    type: "danger",
                    sticky: false,
                });
            });
        }
    }

    startScanning() {
        this.state.isScanning = true;
        // Here you would integrate with a barcode scanner library
        // For now, just simulate
        this.notification.add("Scanner mode activated (demo)", {
            type: "info",
            sticky: false,
        });

        setTimeout(() => {
            this.state.isScanning = false;
        }, 3000);
    }
}

// Template for the barcode field
BarcodeField.template = "loyalty_card_barcode.BarcodeField";

// Register the field
registry.category("fields").add("barcode_display_field", {
    component: BarcodeField,
});

// Register for different view types
registry.category("fields").add("loyalty_barcode", {
    component: BarcodeField,
    displayName: "Loyalty Barcode",
    supportedTypes: ["char"],
    extractProps: ({ attrs }) => ({
        placeholder: attrs.placeholder,
        readonly: attrs.readonly,
    }),
});
/** @odoo-module **/

import { registry } from "@web/core/registry";
import { Component, onWillStart, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";

export class LoyaltyCardBarcodeWidget extends Component {
    static template = "loyalty_card_barcode.BarcodeWidget";
    static props = {
        barcode_value: { type: String, optional: true },
        readonly: { type: Boolean, optional: true },
    };

    setup() {
        this.orm = useService("orm");
        this.state = useState({
            barcodeValue: this.props.barcode_value || "",
            isGenerating: false,
        });
    }

    get barcodeDisplay() {
        // Format barcode for display (XXXX-XXXX-XXXX)
        const barcode = this.state.barcodeValue || "";
        if (barcode.length >= 12) {
            return `${barcode.slice(0, 4)}-${barcode.slice(4, 8)}-${barcode.slice(8, 12)}`;
        }
        return barcode;
    }

    get barcodeDataUrl() {
        // Generate SVG barcode
        if (!this.state.barcodeValue) return "";

        const barcode = this.state.barcodeValue.replace(/[^A-Z0-9]/g, '');
        const barWidth = 2;
        const barHeight = 60;
        const width = barcode.length * 14;

        // Simple barcode pattern (for demonstration)
        let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${barHeight}">`;

        for (let i = 0; i < barcode.length; i++) {
            const charCode = barcode.charCodeAt(i);
            const pattern = charCode.toString(2).padStart(8, '0');

            for (let j = 0; j < 8; j++) {
                if (pattern[j] === '1') {
                    const x = (i * 14) + (j * barWidth);
                    svgContent += `<rect x="${x}" y="0" width="${barWidth}" height="${barHeight}" fill="black"/>`;
                }
            }
        }

        svgContent += `</svg>`;

        // Convert to data URL
        const encoded = btoa(svgContent);
        return `data:image/svg+xml;base64,${encoded}`;
    }

    async regenerateBarcode() {
        this.state.isGenerating = true;
        try {
            // This would call a server method to generate new barcode
            // For now, just simulate generation
            const timestamp = Date.now().toString();
            const newBarcode = 'LC' + timestamp.slice(-10);
            this.state.barcodeValue = newBarcode;

            // Trigger animation
            setTimeout(() => {
                this.state.isGenerating = false;
            }, 300);
        } catch (error) {
            console.error("Error generating barcode:", error);
            this.state.isGenerating = false;
        }
    }
}

// Register the widget
registry.category("fields").add("loyalty_card_barcode_widget", {
    component: LoyaltyCardBarcodeWidget,
});
#!/bin/bash

# Script to update the loyalty_card_barcode module

echo "🔄 Updating loyalty_card_barcode module..."
echo "=================================="

# Stop Odoo service
echo "🛑 Stopping Odoo service..."
sudo service odoo stop

# Update the module
echo "📦 Updating module in database..."
cd /home/h/PycharmProjects/odoo_17_v0999
./odoo-bin -c /etc/odoo/odoo.conf -d your_database_name -u loyalty_card_barcode --stop-after-init

# Restart Odoo service
echo "🚀 Starting Odoo service..."
sudo service odoo start

echo "✅ Module updated successfully!"
echo "=================================="
echo "Please clear your browser cache (Ctrl+Shift+R) and try again."

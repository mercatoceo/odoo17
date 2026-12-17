#!/bin/bash

# Script to manage loyalty points disabling

echo "=========================================="
echo "🚫 LOYALTY POINTS DISABLE MANAGER"
echo "=========================================="

if [ "$1" == "install" ]; then
    echo "📦 Installing module with DISABLED points updates..."
    
    # Update module
    odoo-bin -u loyalty_card_barcode --stop-after-init
    
    echo "✅ Module installed - Points updates are now DISABLED"
    echo "⚠️  WARNING: Loyalty cards will NOT update points anymore!"
    
elif [ "$1" == "uninstall" ]; then
    echo "🗑️  Uninstalling module to restore points updates..."
    
    # Uninstall module
    odoo-bin shell <<EOF
env['ir.module.module'].search([('name', '=', 'loyalty_card_barcode')]).button_uninstall()
env.cr.commit()
EOF
    
    echo "✅ Module uninstalled - Points updates are now ENABLED"
    echo "✅ Loyalty system restored to normal operation"
    
elif [ "$1" == "test" ]; then
    echo "🧪 Testing points blocking..."
    
    # Test script
    odoo-bin shell <<EOF
# Get a test loyalty card
card = env['loyalty.card'].search([], limit=1)
if card:
    old_points = card.points
    print(f"Current points: {old_points}")
    
    # Try to update points
    try:
        card.points = old_points + 100
        print("❌ ERROR: Points were updated! Blocking failed!")
    except:
        print("✅ SUCCESS: Points update was blocked!")
    
    # Check if points changed
    if card.points == old_points:
        print("✅ Points remain unchanged: {0}".format(card.points))
    else:
        print("❌ Points changed from {0} to {1}".format(old_points, card.points))
else:
    print("No loyalty cards found for testing")
EOF
    
else
    echo "Usage: $0 [install|uninstall|test]"
    echo ""
    echo "Options:"
    echo "  install   - Install module and disable points updates"
    echo "  uninstall - Uninstall module and restore points updates"
    echo "  test      - Test if points blocking is working"
fi

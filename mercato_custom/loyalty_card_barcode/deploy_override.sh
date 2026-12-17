#!/bin/bash

echo "🚀 LOYALTY BARCODE - FULL OVERRIDE DEPLOYMENT"
echo "============================================="
echo ""

# ألوان للتوضيح
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}1. Stopping Odoo service...${NC}"
sudo systemctl stop odoo17

echo -e "${YELLOW}2. Clearing cache...${NC}"
rm -rf /tmp/odo*
rm -rf ~/.cache/odoo*

echo -e "${YELLOW}3. Updating module...${NC}"
cd /home/h/PycharmProjects/odoo_17_v0999/
python3 odoo-bin -d your_database -u loyalty_card_barcode --stop-after-init

echo -e "${YELLOW}4. Starting Odoo service...${NC}"
sudo systemctl start odoo17

echo -e "${GREEN}✅ DEPLOYMENT COMPLETE!${NC}"
echo ""
echo "🎯 IMPORTANT NOTES:"
echo "  - Odoo's native loyalty is now DISABLED"
echo "  - Our custom system has FULL CONTROL"
echo "  - Check logs at: /var/log/odoo/odoo17.log"
echo ""
echo -e "${YELLOW}To verify override is working:${NC}"
echo "  tail -f /var/log/odoo/odoo17.log | grep 'LOYALTY'"
echo ""
echo "============================================="

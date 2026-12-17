#!/bin/bash
# Deployment Script - Loyalty Card Barcode Fix
# Version: 1.2.0
# Date: 14 Oct 2025

echo "🚀 Starting Deployment of Loyalty Card Barcode Fix..."
echo ""

# Configuration
MODULE_NAME="loyalty_card_barcode"
ODOO_USER="odoo"
ODOO_SERVICE="odoo"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored messages
print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "ℹ️  $1"
}

# Step 1: Backup
echo ""
print_info "Step 1: Creating backup..."
BACKUP_DIR="/tmp/loyalty_card_barcode_backup_$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -f "models/pos_order.py" ]; then
    cp models/pos_order.py "$BACKUP_DIR/"
    print_success "Backup created at: $BACKUP_DIR"
else
    print_error "File not found: models/pos_order.py"
    exit 1
fi

# Step 2: Verify file content
echo ""
print_info "Step 2: Verifying new file content..."

if grep -q "result = super().confirm_coupon_programs(coupon_data)" models/pos_order.py; then
    print_success "File contains correct code"
else
    print_error "File does not contain expected code!"
    print_warning "Expected to find: result = super().confirm_coupon_programs(coupon_data)"
    exit 1
fi

# Step 3: Stop Odoo service
echo ""
print_info "Step 3: Stopping Odoo service..."
sudo systemctl stop $ODOO_SERVICE

if [ $? -eq 0 ]; then
    print_success "Odoo service stopped"
else
    print_error "Failed to stop Odoo service"
    exit 1
fi

# Step 4: Update module
echo ""
print_info "Step 4: Updating module..."
sudo -u $ODOO_USER odoo-bin -u $MODULE_NAME --stop-after-init

if [ $? -eq 0 ]; then
    print_success "Module updated successfully"
else
    print_error "Module update failed!"
    print_warning "Rolling back..."
    cp "$BACKUP_DIR/pos_order.py" models/pos_order.py
    exit 1
fi

# Step 5: Start Odoo service
echo ""
print_info "Step 5: Starting Odoo service..."
sudo systemctl start $ODOO_SERVICE

if [ $? -eq 0 ]; then
    print_success "Odoo service started"
else
    print_error "Failed to start Odoo service"
    print_warning "Rolling back..."
    cp "$BACKUP_DIR/pos_order.py" models/pos_order.py
    sudo systemctl start $ODOO_SERVICE
    exit 1
fi

# Step 6: Wait for Odoo to start
echo ""
print_info "Step 6: Waiting for Odoo to fully start (30 seconds)..."
sleep 30

# Step 7: Check logs
echo ""
print_info "Step 7: Checking logs for errors..."
LOG_FILE="/var/log/odoo/odoo.log"

if [ -f "$LOG_FILE" ]; then
    RECENT_ERRORS=$(tail -n 100 "$LOG_FILE" | grep -i "error\|exception\|traceback" | grep -v "LOYALTY BARCODE" | wc -l)
    
    if [ $RECENT_ERRORS -eq 0 ]; then
        print_success "No errors found in recent logs"
    else
        print_warning "Found $RECENT_ERRORS potential errors in logs"
        print_info "Please review: tail -n 100 $LOG_FILE"
    fi
    
    # Check for success messages
    if tail -n 100 "$LOG_FILE" | grep -q "Allowing card creation"; then
        print_success "Found 'Allowing card creation' in logs - module is active"
    else
        print_warning "Did not find expected log messages yet"
        print_info "This may be normal if no orders have been processed yet"
    fi
else
    print_warning "Log file not found: $LOG_FILE"
fi

# Step 8: Database verification
echo ""
print_info "Step 8: Verifying database..."

# Check if we can connect to database
if command -v psql &> /dev/null; then
    print_info "Checking loyalty cards in database..."
    
    CARD_COUNT=$(sudo -u postgres psql -d your_database_name -t -c "SELECT COUNT(*) FROM loyalty_card;" 2>/dev/null | xargs)
    
    if [ ! -z "$CARD_COUNT" ]; then
        print_success "Found $CARD_COUNT loyalty cards in database"
        
        NO_BARCODE=$(sudo -u postgres psql -d your_database_name -t -c "SELECT COUNT(*) FROM loyalty_card WHERE barcode IS NULL OR barcode = '';" 2>/dev/null | xargs)
        
        if [ "$NO_BARCODE" -eq 0 ]; then
            print_success "All cards have barcodes ✅"
        else
            print_warning "$NO_BARCODE cards without barcodes found"
        fi
        
        NON_ZERO_POINTS=$(sudo -u postgres psql -d your_database_name -t -c "SELECT COUNT(*) FROM loyalty_card WHERE points != 0;" 2>/dev/null | xargs)
        
        if [ "$NON_ZERO_POINTS" -eq 0 ]; then
            print_success "All cards have 0 points ✅"
        else
            print_warning "$NON_ZERO_POINTS cards with non-zero points found"
        fi
    fi
else
    print_warning "psql not available, skipping database verification"
fi

# Step 9: Summary
echo ""
echo "═══════════════════════════════════════════════════════"
echo "  DEPLOYMENT SUMMARY"
echo "═══════════════════════════════════════════════════════"
print_success "Module: $MODULE_NAME"
print_success "Version: 1.2.0"
print_success "Backup: $BACKUP_DIR"
print_success "Service: Running"
echo ""
print_info "Next Steps:"
echo "  1. Test card creation with a new customer"
echo "  2. Monitor logs: tail -f /var/log/odoo/odoo.log | grep LOYALTY"
echo "  3. Check documentation: README_UPDATED.md"
echo "  4. Review testing guide: TESTING_GUIDE.md"
echo ""
print_warning "Important: Test thoroughly before marking as complete!"
echo "═══════════════════════════════════════════════════════"
echo ""

print_success "🎉 Deployment Complete!"
echo ""

# Step 10: Offer to tail logs
echo ""
read -p "Would you like to tail the logs now? (y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Tailing logs (Press Ctrl+C to exit)..."
    tail -f "$LOG_FILE" | grep --color=auto "LOYALTY BARCODE\|Error\|Exception"
fi

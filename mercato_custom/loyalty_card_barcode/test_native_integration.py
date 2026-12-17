#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Test Script for Loyalty Card Barcode Module
============================================
This script tests the native Odoo integration for applying loyalty points.
"""

# Test Configuration
TEST_CONFIG = {
    'program': {
        'name': 'Test Loyalty Program',
        'program_type': 'loyalty',
        'applies_on': 'both',
        'trigger': 'auto',
    },
    'rules': [
        {
            'name': 'Points per Money',
            'reward_point_mode': 'money',
            'reward_point_amount': 1,  # 1 point per 10 currency
            'minimum_amount': 50,
        }
    ],
    'rewards': [
        {
            'name': '5% Discount',
            'reward_type': 'discount',
            'discount_mode': 'percent',
            'discount': 5,
            'required_points': 50,
            'discount_applicability': 'order',
        },
        {
            'name': '10% Discount',
            'reward_type': 'discount',
            'discount_mode': 'percent',
            'discount': 10,
            'required_points': 100,
            'discount_applicability': 'order',
        },
        {
            'name': 'Fixed Discount',
            'reward_type': 'discount',
            'discount_mode': 'per_order',
            'discount': 25,
            'required_points': 200,
            'discount_applicability': 'order',
        }
    ],
    'test_card': {
        'code': '04412345678',
        'points': 150,
        'partner_id': 1,
    },
    'test_order': {
        'products': [
            {'name': 'Product A', 'price': 100, 'qty': 2},
            {'name': 'Product B', 'price': 50, 'qty': 1},
        ],
        'total': 250,
    }
}

# JavaScript Test Functions (to run in browser console)
JS_TEST_FUNCTIONS = """
// Test Functions for Browser Console
// ====================================

// 1. Test Card Scanning
function testCardScan() {
    const order = odoo.pos.get_order();
    if (!order) {
        console.error("No order found");
        return;
    }
    
    // Simulate card scan
    const cardInfo = {
        card_id: 1,
        barcode: '04412345678',
        code: 'TEST-001',
        program_id: 1,
        partner_id: 1,
        points: 150,
        program_name: 'Test Loyalty Program'
    };
    
    order.setLoyaltyCardFromBarcode(cardInfo);
    console.log("Card scanned successfully");
    console.log("Available points:", order.getAvailablePoints());
}

// 2. Test Apply Points
async function testApplyPoints(points = 100) {
    const order = odoo.pos.get_order();
    if (!order) {
        console.error("No order found");
        return;
    }
    
    console.log("Applying", points, "points...");
    const result = await order.applyLoyaltyPoints(points);
    
    if (result.success) {
        console.log("✅ Points applied successfully");
        
        // Check reward lines
        const rewardLines = order.get_orderlines().filter(l => l.is_reward_line);
        console.log("Reward lines:", rewardLines.length);
        
        rewardLines.forEach(line => {
            console.log("- Discount:", line.get_price_with_tax());
            console.log("  Points used:", line.points_cost);
        });
        
        console.log("New total:", order.get_total_with_tax());
    } else {
        console.error("❌ Failed to apply points:", result.error);
    }
}

// 3. Test Find Reward
function testFindReward(points = 100) {
    const order = odoo.pos.get_order();
    if (!order || !order.loyaltyCardData) {
        console.error("No order or card data");
        return;
    }
    
    const program = odoo.pos.program_by_id[order.loyaltyCardData.program_id];
    if (!program) {
        console.error("Program not found");
        return;
    }
    
    const reward = order.findApplicableReward(program, points);
    if (reward) {
        console.log("Found reward:", reward.name || reward.description);
        console.log("- Type:", reward.reward_type);
        console.log("- Discount:", reward.discount);
        console.log("- Mode:", reward.discount_mode);
        console.log("- Required points:", reward.required_points);
    } else {
        console.log("No applicable reward for", points, "points");
    }
}

// 4. Test Remove Discount
function testRemoveDiscount() {
    const order = odoo.pos.get_order();
    if (!order) {
        console.error("No order found");
        return;
    }
    
    order.removeLoyaltyDiscountLines();
    console.log("Discount lines removed");
    console.log("New total:", order.get_total_with_tax());
}

// 5. Full Test Scenario
async function runFullTest() {
    console.log("=== Starting Full Test ===");
    
    // Step 1: Add products
    console.log("1. Adding products...");
    // (Manually add products first)
    
    // Step 2: Scan card
    console.log("2. Scanning card...");
    testCardScan();
    
    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Step 3: Find best reward
    console.log("3. Finding best reward...");
    testFindReward(150);
    
    // Step 4: Apply points
    console.log("4. Applying points...");
    await testApplyPoints(100);
    
    // Step 5: Check results
    console.log("5. Checking results...");
    const order = odoo.pos.get_order();
    console.log("Final total:", order.get_total_with_tax());
    console.log("Points used:", order.pointsToUse);
    
    console.log("=== Test Complete ===");
}

// Run the test
console.log("Test functions loaded. Run:");
console.log("- testCardScan() - to scan a test card");
console.log("- testApplyPoints(100) - to apply 100 points");
console.log("- testFindReward(150) - to find best reward for 150 points");
console.log("- testRemoveDiscount() - to remove discount lines");
console.log("- runFullTest() - to run complete test scenario");
"""

# Python Test (for server-side)
def test_loyalty_program_setup():
    """Test if loyalty program is set up correctly"""
    print("Testing Loyalty Program Setup...")
    print("-" * 50)
    
    # Test data
    tests = [
        {
            'name': 'Program exists',
            'check': 'loyalty.program',
            'domain': [('program_type', '=', 'loyalty')],
        },
        {
            'name': 'Discount rewards exist',
            'check': 'loyalty.reward',
            'domain': [('reward_type', '=', 'discount')],
        },
        {
            'name': 'Rules configured',
            'check': 'loyalty.rule',
            'domain': [('reward_point_mode', '!=', False)],
        },
        {
            'name': 'Cards with barcodes',
            'check': 'loyalty.card',
            'domain': [('barcode', '!=', False)],
        }
    ]
    
    # Print test SQL queries
    for test in tests:
        print(f"\nTest: {test['name']}")
        print(f"Model: {test['check']}")
        print(f"Domain: {test['domain']}")
        print(f"SQL: SELECT COUNT(*) FROM {test['check'].replace('.', '_')} WHERE ...")
        print("Expected: Count > 0")
    
    print("\n" + "=" * 50)
    print("Run these tests in Odoo shell or database")

# Output test information
if __name__ == "__main__":
    print("=" * 60)
    print("LOYALTY CARD BARCODE MODULE - TEST SUITE")
    print("=" * 60)
    print()
    print("Configuration for Testing:")
    print("-" * 30)
    print("Program Type: loyalty")
    print("Points Rule: 1 point per 10 currency")
    print("Rewards:")
    print("  - 50 points = 5% discount")
    print("  - 100 points = 10% discount") 
    print("  - 200 points = 25 fixed discount")
    print()
    print("Test Card:")
    print("  Barcode: 04412345678")
    print("  Points: 150")
    print()
    print("JavaScript Test Functions:")
    print("-" * 30)
    print(JS_TEST_FUNCTIONS)
    print()
    print("Python Server Tests:")
    print("-" * 30)
    test_loyalty_program_setup()
    print()
    print("HOW TO TEST:")
    print("-" * 30)
    print("1. Open POS")
    print("2. Open browser console (F12)")
    print("3. Copy and paste the JavaScript test functions")
    print("4. Add some products to the order")
    print("5. Run: runFullTest()")
    print()
    print("Expected Results:")
    print("- Card scanned with 150 points")
    print("- 10% discount applied (100 points used)")
    print("- Order total reduced by 10%")
    print("- Reward line added with negative price")
    print()
    print("=" * 60)

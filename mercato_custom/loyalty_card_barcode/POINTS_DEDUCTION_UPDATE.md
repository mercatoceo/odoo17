# 🔥 تحديثات نظام خصم النقاط - Loyalty Points Deduction System Update

## التاريخ: 2024

## الهدف:
جعل موديول `loyalty_card_barcode` يخصم النقاط من رصيد البطاقة بشكل صحيح مثل نظام Odoo الأصلي.

## المشكلة الأساسية:
- الموديول كان يطبق الخصومات لكن **لا يخصم النقاط** من رصيد البطاقة
- النقاط كانت تبقى كما هي حتى بعد استخدامها
- لم يكن هناك تتبع للنقاط المكتسبة من الطلبات

## الحل المطبق:

### 1. **Frontend (JavaScript)**:

#### A) `order.js` - التحديثات:
```javascript
// إضافة couponPointChanges لتتبع النقاط
this.couponPointChanges = {
    [card_id]: {
        points: pointsEarned,  // النقاط المكتسبة
        program_id: program_id,
        coupon_id: card_id,
        barcode: barcode
    }
};

// حساب النقاط في الوقت الفعلي
_getRealCouponPoints(coupon_id) {
    // رصيد البطاقة + النقاط المكتسبة - النقاط المستخدمة
}

// تصدير البيانات للخادم
export_as_JSON() {
    json.couponPointChanges = this.couponPointChanges;
}
```

#### B) الدوال الجديدة:
- `_calculatePointsEarned()`: حساب النقاط المكتسبة من الطلب
- `_getRealCouponPoints()`: حساب الرصيد الفعلي
- `_getUsedPoints()`: حساب النقاط المستخدمة

### 2. **Backend (Python)**:

#### `pos_order.py` - معالجة خصم النقاط:
```python
def _process_order(self, order, draft, existing_order):
    # معالجة couponPointChanges
    if 'couponPointChanges' in order:
        self._process_loyalty_points_from_barcode(order)

def _process_loyalty_points_from_barcode(self, order_data):
    # حساب النقاط المكتسبة
    points_earned = changes.get('points', 0)
    
    # حساب النقاط المستخدمة من reward lines
    for line in order_data['lines']:
        if line.get('is_reward_line'):
            points_used += line.get('points_cost', 0)
    
    # تحديث رصيد البطاقة
    loyalty_card.points += (points_earned - points_used)
```

## كيفية عمل النظام:

### عند مسح البطاقة:
1. تسجيل رصيد البطاقة الحالي
2. حساب النقاط المكتسبة من الطلب
3. تهيئة `couponPointChanges`

### عند تطبيق الخصم:
1. إضافة `reward line` مع `points_cost`
2. تحديث النقاط المكتسبة بعد الخصم
3. حساب الرصيد النهائي

### عند إرسال الطلب:
1. إرسال `couponPointChanges` مع بيانات الطلب
2. الخادم يحسب: النقاط المكتسبة - النقاط المستخدمة
3. تحديث رصيد البطاقة في قاعدة البيانات

## مثال عملي:

```
رصيد البطاقة: 500 نقطة
الطلب: 1000 جنيه
النقاط المكتسبة: 100 نقطة (10%)
النقاط المستخدمة: 150 نقطة

الحساب:
الرصيد النهائي = 500 + 100 - 150 = 450 نقطة
```

## الملفات المعدلة:

1. `/static/src/overrides/models/order.js` - تتبع النقاط في Frontend
2. `/models/pos_order.py` - معالجة خصم النقاط في Backend
3. `/models/__init__.py` - تضمين pos_order

## النتيجة:

✅ النقاط تُخصم بشكل صحيح من رصيد البطاقة
✅ النقاط المكتسبة تُضاف للرصيد
✅ توافق كامل مع نظام Odoo الأصلي
✅ تتبع دقيق لكل حركات النقاط

## ملاحظات للمطورين:

1. تأكد من أن `couponPointChanges` موجود دائماً في الطلب
2. `points_cost` يجب أن يكون موجود في كل `reward line`
3. الخادم يتعامل مع النقاط المؤقتة (ID سالب) والدائمة
4. يتم تسجيل كل العمليات في log للمراجعة

## للاختبار:

1. امسح بطاقة ولاء
2. أضف منتجات للطلب
3. اضغط "Change Points" وطبق نقاط
4. أكمل الطلب
5. تحقق من رصيد البطاقة في قاعدة البيانات

يجب أن ترى:
- النقاط المكتسبة مضافة ✅
- النقاط المستخدمة مخصومة ✅
- الرصيد النهائي صحيح ✅

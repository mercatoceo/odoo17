# POS Report Optimizer — Emergency Performance Fix

## المشكلة اللي بتحلها

| المشكلة | التأثير |
|---|---|
| `report_pos_order` VIEW بتعيد تنفيذ 7-table JOIN في كل query | كل report يستغرق 30–56 ثانية |
| مفيش indexes على الجداول الأساسية | PostgreSQL بيعمل Sequential Scan |
| N+1 queries — كل record بيعمل query لوحده | CPU بيوصل 250% |

## الحل

1. **Indexes** على `pos_order_line`, `pos_order`, `product_template`, `product_product`
2. **Materialized View** — البيانات بتتخزن، مش بتتحسب في كل مرة
3. **Auto-refresh** بعد كل POS session تتغلق
4. **Manual refresh** متاح من Settings لو احتجت

---

## طريقة التثبيت على Odoo.sh

### الخطوة 1 — رفع المديول
```bash
# في Git repository بتاعك
cp -r pos_report_optimizer /path/to/your/repo/custom_addons/
git add .
git commit -m "fix: emergency POS report performance optimization"
git push
```

### الخطوة 2 — تثبيت من Odoo
1. Settings → Activate Developer Mode
2. Apps → Update Apps List
3. ابحث عن "POS Report Optimizer"
4. اضغط Install

### الخطوة 3 — تحقق من النتيجة
بعد التثبيت، في الـ logs هتلاقي:
```
POS Optimizer: starting initialization ...
POS Optimizer: index idx_pol_order_id created/verified
...
POS Optimizer: MATERIALIZED VIEW created successfully with indexes.
POS Optimizer: initialization complete.
```

---

## Manual Refresh (لو احتجت)

في حالة محتاج تعمل refresh يدوي للبيانات:

**من الكود:**
```python
self.env['report.pos.order'].refresh_materialized_view()
```

**من psql مباشرة (emergency):**
```sql
REFRESH MATERIALIZED VIEW CONCURRENTLY report_pos_order;
```

---

## ملاحظات مهمة

- الـ `CONCURRENTLY` في الـ refresh معناه **مفيش lock** — المستخدمين هيفضلوا شغالين أثناء الـ refresh
- الـ refresh بيحصل **تلقائياً** بعد كل session تتغلق
- لو عندك sessions كتير بتتغلق في نفس الوقت، الـ refresh هيحصل مرة لكل session (مش مشكلة، CONCURRENTLY بيتعامل مع ده)
- أول تثبيت للمديول هياخد وقت حسب حجم البيانات (الـ VIEW بتتبني من الأول)

## Rollback (لو في مشكلة)

```sql
-- إزالة الـ materialized view والرجوع للـ view العادية
DROP MATERIALIZED VIEW IF EXISTS report_pos_order CASCADE;

-- ثم upgrade الـ point_of_sale module عشان يعيد بناء الـ VIEW العادية
-- من Odoo: Apps → point_of_sale → Upgrade
```

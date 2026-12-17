from collections import defaultdict
from datetime import datetime

from odoo import api, fields, models
from odoo.osv.expression import AND


class PosOrder(models.Model):
    _inherit = "pos.order"

    # Odoo.sh runs with unaccent: ilike becomes unaccent(pos_reference) ILIKE ...
    # which can't use any index. Receipt numbers need no accent folding.
    pos_reference = fields.Char(unaccent=False)

    def init(self):
        # Core already has a btree index named pos_order__pos_reference_index,
        # which cannot serve `ilike '%...%'`. Add a trigram index next to it.
        self.env.cr.execute(
            "CREATE INDEX IF NOT EXISTS pos_order_pos_reference_trgm_idx "
            "ON pos_order USING gin (pos_reference gin_trgm_ops)"
        )

    @api.model
    def search_paid_order_ids(self, config_id, domain, limit, offset):
        """Same result as core, but without the
        `refunded_orderline_id.order_id IN ... OR order_id IN ...` query
        that seq-scans all pos_order_line rows (10M+)."""
        default_domain = [("state", "!=", "draft"), ("state", "!=", "cancel")]
        if domain == []:
            real_domain = AND([[("config_id", "=", config_id)], default_domain])
        else:
            real_domain = AND([domain, default_domain])

        found = self.search(real_domain, limit=limit, offset=offset)
        pos_config = self.env["pos.config"].browse(config_id)
        orders = found.filtered(lambda o: o.currency_id == pos_config.currency_id)

        if not offset and (not limit or len(found) < limit):
            total_count = len(found)
        else:
            total_count = self.search_count(real_domain)

        if not orders:
            return {"ordersInfo": [], "totalCount": total_count}

        Line = self.env["pos.order.line"]
        info = defaultdict(lambda: datetime.min)

        for order, max_date in Line._read_group(
            [("order_id", "in", orders.ids)], ["order_id"], ["write_date:max"]
        ):
            if max_date and info[order.id] < max_date:
                info[order.id] = max_date

        own_lines = Line.search([("order_id", "in", orders.ids)])
        if own_lines:
            for ref_line, max_date in Line._read_group(
                [("refunded_orderline_id", "in", own_lines.ids)],
                ["refunded_orderline_id"],
                ["write_date:max"],
            ):
                key = ref_line.order_id.id
                if max_date and info[key] < max_date:
                    info[key] = max_date

        orders_info = [(o.id, info[o.id]) for o in orders if o.id in info]
        return {"ordersInfo": orders_info, "totalCount": total_count}


class PosOrderLine(models.Model):
    _inherit = "pos.order.line"

    # used by refund lookups; core has no index on it
    refunded_orderline_id = fields.Many2one(index="btree_not_null")


class ResPartner(models.Model):
    _inherit = "res.partner"

    # equality lookups in search_mobile_existance / _check_mobile_unique
    mobile = fields.Char(index=True)

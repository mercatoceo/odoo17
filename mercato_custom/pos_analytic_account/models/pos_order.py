import pytz
from odoo import models, fields, api, _


class PosOrder(models.Model):
    _inherit = 'pos.order'

    account_analytic_id = fields.Many2one(
        comodel_name='account.analytic.account', copy=False, string='Analytic Account')

    @api.model_create_multi
    def create(self, vals_list):
        for vals in vals_list:
            if not vals.get('account_analytic_id') and vals.get('session_id'):
                session = self.env['pos.session'].browse(vals['session_id'])
                analytic = session.account_analytic_id or session.config_id.account_analytic_id
                if analytic:
                    vals['account_analytic_id'] = analytic.id
        return super().create(vals_list)

    def write(self, vals):
        for order in self:
            if order.session_id.config_id.account_analytic_id and not order.account_analytic_id:
                vals['account_analytic_id'] = order.session_id.config_id.account_analytic_id.id
        return super(PosOrder, self).write(vals)

    @api.model
    def _get_invoice_lines_values(self, line_values, pos_order_line):
        res = super()._get_invoice_lines_values(line_values, pos_order_line)
        order = pos_order_line.order_id
        analytic_account = (
            order.account_analytic_id
            or order.session_id.account_analytic_id
            or order.session_id.config_id.account_analytic_id
        )
        if analytic_account:
            res['analytic_distribution'] = {str(analytic_account.id): 100.0}
        return res

    def _prepare_invoice_vals(self):
        self.ensure_one()
        order_sudo = self.sudo()
        timezone = pytz.timezone(self._context.get('tz') or self.env.user.tz or 'UTC')
        invoice_date = fields.Datetime.now() if self.session_id.state == 'closed' else self.date_order
        pos_refunded_invoice_ids = []
        for orderline in order_sudo.lines:
            if orderline.refunded_orderline_id and orderline.refunded_orderline_id.order_id.account_move:
                orig_move = orderline.refunded_orderline_id.order_id.account_move
                if orig_move.company_id == self.company_id:
                    pos_refunded_invoice_ids.append(orig_move.id)

        vals = {
            'invoice_origin': self.name,
            'pos_refunded_invoice_ids': pos_refunded_invoice_ids,
            'journal_id': self.session_id.config_id.invoice_journal_id.id,
            'move_type': 'out_invoice' if self.amount_total >= 0 else 'out_refund',
            'ref': self.name,
            'partner_id': self.partner_id.address_get(['invoice'])['invoice'],
            'partner_bank_id': self._get_partner_bank_id(),
            'currency_id': self.currency_id.id,
            'invoice_user_id': self.user_id.id,
            'invoice_date': invoice_date.astimezone(timezone).date(),
            'fiscal_position_id': self.fiscal_position_id.id,
            'invoice_line_ids': self._prepare_invoice_lines(),
            'invoice_payment_term_id': False,
            'invoice_cash_rounding_id': self.config_id.rounding_method.id
            if self.config_id.cash_rounding and (not self.config_id.only_round_cash_method or any(p.payment_method_id.is_cash_count for p in self.payment_ids))
            else False
        }
        refunded_orders = order_sudo.refunded_order_ids
        if refunded_orders.account_move:
            orig_move = refunded_orders.account_move[0]
            vals['ref'] = _('Reversal of: %s', orig_move.name)
            if orig_move.company_id == self.company_id:
                vals['reversed_entry_id'] = orig_move.id
        elif refunded_orders:
            vals['ref'] = _('Reversal of: %s', ','.join(refunded_orders.mapped('name')))

        if self.note:
            vals.update({'narration': self.note})
        return vals

    def _generate_pos_order_invoice(self):
        return super(PosOrder, self.sudo().with_company(self.company_id))._generate_pos_order_invoice()

    def _export_for_ui(self, order):
        return super()._export_for_ui(order.sudo())


    def action_update_analytic_account(self):
        updated_orders_count = 0
        updated_invoices_count = 0
        updated_lines_count = 0
        processed_sessions = self.env['pos.session']

        for order in self:
            analytic = (
                order.account_analytic_id
                or order.session_id.account_analytic_id
                or order.session_id.config_id.account_analytic_id
            )
            if not analytic:
                continue

            if not order.account_analytic_id:
                order.write({'account_analytic_id': analytic.id})

            analytic_dist = {str(analytic.id): 100.0}

            # 1. Update linked Invoice (account.move)
            if order.account_move:
                inv_lines = order.account_move.line_ids.filtered(
                    lambda l: l.display_type == 'product' or l.account_id.account_type in ('income', 'expense_direct_cost', 'expense')
                )
                if inv_lines:
                    inv_lines.write({'analytic_distribution': analytic_dist})
                    updated_invoices_count += 1
                    updated_lines_count += len(inv_lines)

            # 2. Update linked Stock Valuation moves
            if order.picking_ids:
                stock_moves = self.env['stock.move'].search([('picking_id', 'in', order.picking_ids.ids)])
                val_moves = self.env['account.move'].search([('stock_move_id', 'in', stock_moves.ids)])
                val_lines = val_moves.mapped('line_ids')
                if val_lines:
                    val_lines.write({'analytic_distribution': analytic_dist})
                    updated_lines_count += len(val_lines)

            # 3. Update POS Session journal entry lines
            session = order.session_id
            if session and session not in processed_sessions:
                processed_sessions |= session
                session_moves = self.env['account.move'].search([('ref', 'ilike', session.name)])
                if session.move_id:
                    session_moves |= session.move_id
                session_lines = session_moves.mapped('line_ids').filtered(
                    lambda l: l.account_id.account_type in ('income', 'expense_direct_cost', 'expense')
                )
                if session_lines:
                    session_lines.write({'analytic_distribution': analytic_dist})
                    updated_lines_count += len(session_lines)

            updated_orders_count += 1

        return {
            'type': 'ir.actions.client',
            'tag': 'display_notification',
            'params': {
                'title': _("Analytic Account Updated"),
                'message': _(
                    "Processed %s POS Order(s): Updated %s invoice(s) and %s journal line(s) with analytic account.",
                    updated_orders_count, updated_invoices_count, updated_lines_count
                ),
                'sticky': False,
            }
        }




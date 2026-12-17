# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, api, fields, models
import logging

_logger = logging.getLogger(__name__)

class LoyaltyProgram(models.Model):
    _inherit = 'loyalty.program'

    @api.depends('program_type', 'applies_on')
    def _compute_is_nominative(self):
        """
        This method is standard in loyalty module
        we overrode it with code from odoo saas 17.4
        the main difference here that odoo saas just handle program_type loyalty beside ewallet
        in normal odoo (till current time) it handles only ewallet,so we had to override it by our selves
        """
        for program in self:
            program.is_nominative = program.applies_on == 'both' or\
                (program.program_type in ('ewallet', 'loyalty') and program.applies_on == 'future')

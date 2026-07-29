(function (root) {
  'use strict';
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const json = value => value == null ? null : JSON.stringify(value);
  const cents = value => value == null ? null : root.sqliteMoney.decimalToCents(value);
  const uid = prefix => `${prefix}-${root.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  function totals(quote) {
    const calc = quote.calculationBreakdown || {};
    const from = (centName, ...decimalNames) => quote[centName] != null ? quote[centName] : cents(decimalNames.map(name => quote[name] ?? calc[name]).find(value => value != null) ?? 0);
    return {
      subtotal: from('subtotalCents', 'subtotal'), discount: from('discountTotalCents', 'discountTotal', 'discount'),
      tax: from('taxTotalCents', 'taxTotal', 'tax'), grand: from('grandTotalCents', 'grandTotal', 'finalTotal'),
      down: quote.downPaymentCents ?? cents(quote.downPayment ?? calc.downPayment),
      financed: quote.financedAmountCents ?? cents(quote.financedAmount ?? calc.financedAmount),
      balance: quote.balanceCents ?? cents(quote.balance ?? quote.remainingBalance ?? calc.remainingBalance)
    };
  }
  async function insertChildren(tx, quote, now) {
    const items = quote.items || quote.quoteItems || quote.domainModel?.lineItems || [];
    const fees = quote.fees || quote.domainModel?.fees || [];
    const discounts = quote.discounts || quote.domainModel?.discounts || [];
    for (const [index, item] of items.entries()) {
      // Catalog ids identify products, not quote-item instances. Reusing a catalog
      // item in another draft must never reuse quote_items.id (a global PK).
      const instanceId = `${quote.id}-item-${index + 1}`;
      await tx.execute('INSERT INTO quote_items (id,quote_id,item_type,catalog_item_id,sku,name,description,quantity,unit_price_cents,subtotal_cents,taxable,discountable,sort_order,snapshot_json,notes,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)', [instanceId, quote.id, item.itemType || item.kind || null, item.catalogItemId || item.id || null, item.sku || null, item.name || item.description || '', item.description || null, Number.isInteger(item.quantity) ? item.quantity : 1, item.unitPriceCents ?? cents(item.unitPrice ?? 0), item.subtotalCents ?? cents(item.subtotal ?? item.lineTotal ?? 0), item.taxable === false ? 0 : 1, item.discountable === false ? 0 : 1, item.sortOrder ?? item.position ?? index, json(item.snapshot || item), item.notes || null, item.createdAt || now, item.updatedAt || now]);
    }
    for (const [table, rows] of [['quote_fees', fees], ['quote_discounts', discounts]]) {
      for (const row of rows) {
        await tx.execute(`INSERT INTO ${table} (id,quote_id,type,name,amount_cents,percentage_basis_points,taxable,reason,metadata_json,created_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`, [row.id || uid(table === 'quote_fees' ? 'fee' : 'discount'), quote.id, row.type || null, row.name || row.label || '', row.amountCents ?? cents(row.amount), row.percentageBasisPoints ?? (row.percentage == null ? null : root.sqliteMoney.percentageToBasisPoints(row.percentage)), row.taxable ? 1 : 0, row.reason || null, json(row.metadata || row), row.createdAt || now, row.updatedAt || now]);
      }
    }
  }
  async function insertQuote(tx, quote) {
    const now = new Date().toISOString();
    const amount = totals(quote);
    await tx.execute('INSERT INTO quotes (id,quote_number,customer_id,status,schema_version,revision,branch,seller,business_concept_json,trailer_configuration_json,calculation_breakdown_json,taxes_json,terms_json,notes,subtotal_cents,discount_total_cents,tax_total_cents,grand_total_cents,down_payment_cents,financed_amount_cents,balance_cents,created_at,updated_at,expiration_date,accepted_at,deleted_at,full_snapshot_json) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)', [quote.id, quote.quoteNumber, quote.customerId || quote.customer?.id || null, quote.status || 'Draft', quote.schemaVersion || 2, quote.revision || 1, quote.branch || null, quote.seller || null, json(quote.businessConcept), json(quote.trailerConfiguration), json(quote.calculationBreakdown), json(quote.taxes), json(quote.terms), quote.notes || null, amount.subtotal, amount.discount, amount.tax, amount.grand, amount.down, amount.financed, amount.balance, quote.createdAt || now, quote.updatedAt || now, quote.expirationDate || null, quote.acceptedAt || null, quote.deletedAt || null, JSON.stringify(quote)]);
    await insertChildren(tx, quote, now);
  }
  function createSqliteQuoteRepository(db, counterRepository) {
    const api = {
      async listQuotes() { return Promise.all((await db.select('SELECT id FROM quotes WHERE deleted_at IS NULL ORDER BY created_at DESC')).map(row => this.getQuoteById(row.id))); },
      async getQuoteById(id) {
        const row = (await db.select('SELECT full_snapshot_json,revision FROM quotes WHERE id=$1', [id]))[0];
        if (!row) return null;
        const quote = JSON.parse(row.full_snapshot_json);
        quote.revision = row.revision;
        return quote;
      },
      async createQuote(quote) {
        try { await db.transaction(tx => insertQuote(tx, clone(quote))); return { ok: true, record: await this.getQuoteById(quote.id), quote: await this.getQuoteById(quote.id) }; }
        catch (error) { if (/unique|primary key|constraint/i.test(String(error))) return { ok: false, code: 'SQLITE_CONSTRAINT_FAILED', error: 'A quote persistence constraint was not satisfied.', technicalDetail:String(error) }; throw error; }
      },
      async updateQuote(id, changes) {
        const existing = await this.getQuoteById(id);
        if (!existing) return { ok: false, code: 'RECORD_NOT_FOUND', error: 'Quote not found.' };
        const next = { ...existing, ...clone(changes), id, quoteNumber: existing.quoteNumber, revision: existing.revision || 1, updatedAt: new Date().toISOString() };
        await db.transaction(async tx => { await tx.execute('DELETE FROM quotes WHERE id=$1', [id]); await insertQuote(tx, next); });
        return { ok: true, record: await this.getQuoteById(id), quote: await this.getQuoteById(id) };
      },
      async upsertQuote(quote) { return (await this.getQuoteById(quote.id)) ? this.updateQuote(quote.id, quote) : this.createQuote(quote); },
      async deleteQuote(id) { const result = await db.transaction(tx => tx.execute('DELETE FROM quotes WHERE id=$1', [id])); return result.rowsAffected ? { ok: true } : { ok: false, code: 'RECORD_NOT_FOUND', error: 'Quote not found.' }; },
      async duplicateQuote(id, overrides = {}) {
        const existing = await this.getQuoteById(id);
        if (!existing) return { ok: false, code: 'RECORD_NOT_FOUND', error: 'Quote not found.' };
        const copy = { ...clone(existing), ...clone(overrides), id: overrides.id || uid('quote'), quoteNumber: overrides.quoteNumber || await counterRepository.getNextQuoteNumber(), revision: 1, revisionNumber:1, previousRevisionId:null, revisionReason:null, sentSnapshots:[], statusHistory:[], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        for (const collection of ['items', 'quoteItems', 'fees', 'discounts']) if (Array.isArray(copy[collection])) copy[collection] = copy[collection].map(row => ({ ...row, id: uid(collection.replace(/s$/, '')) }));
        return this.createQuote(copy);
      },
      async searchQuotes(criteria = {}) { return this.filterQuotes(criteria); },
      async filterQuotes(criteria = {}) {
        const clauses = ['deleted_at IS NULL']; const values = [];
        if (criteria.status) { values.push(criteria.status); clauses.push(`status=$${values.length}`); }
        if (criteria.customerId) { values.push(criteria.customerId); clauses.push(`customer_id=$${values.length}`); }
        if (criteria.query) { values.push(`%${criteria.query}%`); clauses.push(`(quote_number LIKE $${values.length} COLLATE NOCASE OR full_snapshot_json LIKE $${values.length} COLLATE NOCASE)`); }
        const rows = await db.select(`SELECT id FROM quotes WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC`, values);
        return Promise.all(rows.map(row => this.getQuoteById(row.id)));
      }
    };
    return api;
  }
  root.createSqliteQuoteRepository = createSqliteQuoteRepository;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteQuoteRepository };
})(typeof window !== 'undefined' ? window : globalThis);

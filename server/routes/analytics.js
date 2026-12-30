'use strict';
// Dashboard agregat: Wellbeing Unit (Atasan), Dashboard RO (Admin RO/RHCBP), Dashboard HC (Super Admin CTR).
const express = require('express');
const db = require('../db');
const R = require('../lib/rules');
const A = require('../lib/analytics');
const { has, audit, activeGrant } = require('../lib/auth');
const { csvCell, intIn } = require('../lib/validate');
const params = require('../lib/params');
const PILOT = require('../lib/pilot');

const router = express.Router();
const DEMOGRAPHIC = ['gender', 'age', 'tenure', 'employment', 'jabatan'];

/** Tentukan cakupan data yang BOLEH dilihat — ditegakkan di server, bukan di UI. */
function resolveScope(req) {
  const u = req.user, view = req.query.view;
  const groupBy = ['unit', 'ro', 'ukotype', 'uko', ...DEMOGRAPHIC].includes(req.query.groupBy) ? req.query.groupBy : 'unit';
  if (view === 'unit') {
    if (!has(u, 'ATASAN') || !u.leads_unit_id) return { error: 'Fitur Wellbeing Unit khusus untuk atasan/pimpinan unit.' };
    const root = db.get('SELECT * FROM units WHERE id=?', u.leads_unit_id);
    return { label: root.name, scope: { unitPath: root.path }, groupBy: groupBy === 'uko' ? 'uko' : 'unit', rootUnit: root };
  }
  if (view === 'ro') {
    if (!has(u, 'ADMIN_RO')) return { error: 'Khusus Admin Regional Office.' };
    const ro = db.get('SELECT * FROM units WHERE id=?', u.ro_id);
    const grant = activeGrant(u.id, 'RHCBP_DETAIL');
    if (DEMOGRAPHIC.includes(groupBy) && !grant) return { error: 'Rincian demografis memerlukan izin akses dari CTR (BR-11).' };
    // Drill-down hingga UKO (KC/KCP/Kantor Kas/BRI Unit) — hanya di dalam wilayah RO sendiri.
    if (req.query.unit) {
      const root = db.get('SELECT * FROM units WHERE id=?', req.query.unit);
      if (!root || root.ro_id !== u.ro_id) return { error: 'Unit berada di luar wilayah Anda.' };
      return { label: root.name, scope: { unitPath: root.path }, groupBy: groupBy === 'ro' ? 'unit' : groupBy, rootUnit: root, grant };
    }
    return { label: ro.name, scope: ro.type === 'KP' ? { roId: 'KP' } : { roId: ro.id }, groupBy: groupBy === 'ro' ? 'unit' : groupBy, rootUnit: ro.type === 'KP' ? null : ro, grant };
  }
  if (view === 'ctr') {
    if (!has(u, 'SUPER_ADMIN')) return { error: 'Khusus Super Admin (CTR Group).' };
    const root = req.query.unit ? db.get('SELECT * FROM units WHERE id=?', req.query.unit) : null;
    if (req.query.unit && !root) return { error: 'Unit tidak ditemukan.' };
    return { label: root ? root.name : 'Seluruh BRI', scope: root ? { unitPath: root.path } : {}, groupBy: groupBy === 'unit' && !root ? 'unit' : groupBy, rootUnit: root };
  }
  return { error: 'Parameter view tidak valid.' };
}

router.get('/overview', (req, res) => {
  const s = resolveScope(req);
  if (s.error) return res.status(403).json({ error: s.error });
  const data = A.overview({ ...s, period: req.query.period });
  if (req.query.view === 'ctr') {
    // Statistik rujukan hanya total nasional (tanpa identitas, tanpa rincian unit) untuk memantau SLA layanan HSC.
    const ref = db.all('SELECT tier, status, count(*) n FROM referrals GROUP BY tier, status');
    const sla = db.get(`SELECT count(*) total, sum(CASE WHEN contacted_at IS NOT NULL AND contacted_at <= due_at THEN 1 ELSE 0 END) ontime
      FROM referrals WHERE consent_contact=1 AND due_at IS NOT NULL AND (contacted_at IS NOT NULL OR due_at < ?)`, require('../lib/params').now().toISOString());
    data.referrals = { byStatus: ref, slaPct: sla.total ? Math.round((sla.ontime / sla.total) * 1000) / 10 : null };
  }
  data.grant = s.grant ? { expires_at: s.grant.expires_at } : null;
  audit(req, 'VIEW_AGGREGATE', null, { view: req.query.view, scope: s.label, groupBy: s.groupBy, period: data.period });
  res.json(data);
});

// Dashboard bercerita per TW (agregat): ringkasan, pembanding TW sebelumnya, tren aspek per TW, kuadran unit, tren program & mood.
router.get('/story', (req, res) => {
  const s = resolveScope(req);
  if (s.error) return res.status(403).json({ error: s.error });
  try {
    const data = A.story({ ...s, tw: String(req.query.tw || ''), withJabatan: req.query.view === 'ctr' || (req.query.view === 'ro' && !!s.grant), withImpact: req.query.view === 'ctr' });
    if (req.query.view === 'ctr') {
      const sla = db.get(`SELECT count(*) total, sum(CASE WHEN contacted_at IS NOT NULL AND contacted_at <= due_at THEN 1 ELSE 0 END) ontime
        FROM referrals WHERE consent_contact=1 AND due_at IS NOT NULL AND (contacted_at IS NOT NULL OR due_at < ?)`, require('../lib/params').now().toISOString());
      data.hsc = { total: db.get('SELECT count(*) n FROM referrals').n, slaPct: sla.total ? Math.round((sla.ontime / sla.total) * 1000) / 10 : null };
    }
    audit(req, 'VIEW_AGGREGATE', null, { view: req.query.view, scope: s.label, groupBy: s.groupBy, tw: data.tw.code });
    res.json(data);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Terjadi kesalahan pada server.' }); }
});

router.get('/export.csv', (req, res) => {
  const s = resolveScope(req);
  if (s.error) return res.status(403).json({ error: s.error });
  const d = A.overview({ ...s, period: req.query.period });
  const lines = [['Kelompok', 'n', 'Indeks', ...R.DIMENSIONS.flatMap((x) => [`${R.DIM_LABEL[x]} rata2`, `${R.DIM_LABEL[x]} % Perlu Dukungan`])].join(',')];
  for (const r of d.breakdown || []) lines.push([csvCell(r.name), r.suppressed ? `<${d.minN}` : r.n, r.suppressed ? '' : r.overall, ...R.DIMENSIONS.flatMap((x) => (r.suppressed ? ['', ''] : [r.dims[x]?.avg ?? '', r.dims[x]?.dukungan ?? '']))].join(','));
  audit(req, 'EXPORT_AGGREGATE', null, { view: req.query.view, scope: s.label });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="agregat-wellbeing-${d.period}.csv"`);
  res.send('﻿' + lines.join('\n'));
});

// Catat unduhan/salinan kartu dashboard (data agregat yang sudah diterima klien) ke audit trail.
const EXPORT_CARDS = new Set(['story', 'overall', 'facets', 'heat', 'quad', 'trend', 'units', 'programs', 'mood', 'heatj', 'xlsx', 'kpi', 'dist', 'movers', 'map', 'funnel', 'impact']);
router.post('/export-log', (req, res) => {
  const card = String(req.body?.card || ''); const view = String(req.body?.view || '');
  if (!EXPORT_CARDS.has(card) || !['unit', 'ro', 'ctr'].includes(view)) return res.status(400).json({ error: 'Permintaan tidak valid.' });
  const s = resolveScope({ ...req, query: { view } });
  if (s.error) return res.status(403).json({ error: s.error });
  audit(req, 'EXPORT_AGGREGATE', null, { view, card, scope: s.label });
  res.json({ ok: true });
});

// ---------- Hasil piloting untuk Admin RO (Dashboard RO → "Sumber data") ----------
// Hanya agregat dashboard; analisis psikometri (butir, reliabilitas, CFA, uji beda, kesimpulan) tetap khusus CTR.
const PILOT_RO_CARDS = new Set(['story', 'kpi', 'aspects', 'kpidist', 'quad', 'units', 'groups', 'heatg', 'heatj', 'heatu', 'xlsx']);
const pilotReader = (u) => has(u, 'ADMIN_RO') || has(u, 'SUPER_ADMIN');
const roPilotData = (d) => ({ ...d, items: [], reliability: [], cfa: [], diffs: [], conclusion: [] });
router.get('/pilots', (req, res) => {
  if (!pilotReader(req.user)) return res.status(403).json({ error: 'Khusus Admin Regional Office / CTR.' });
  res.json({ minN: params.num('anonymity_min_n'), datasets: PILOT.listDatasets() });
});
router.get('/pilots/:id', (req, res) => {
  if (!pilotReader(req.user)) return res.status(403).json({ error: 'Khusus Admin Regional Office / CTR.' });
  const id = intIn(req.params.id, 1, 1e9); if (!id) return res.status(400).json({ error: 'ID tidak valid.' });
  const L = PILOT.loadDataset(id, params.num('anonymity_min_n')); if (L.error) return res.status(L.status).json({ error: L.error });
  audit(req, 'PILOT_VIEW', null, { id, view: 'ro' });
  res.json({ id: L.row.id, title: L.row.title, periodLabel: L.row.period_label, n: L.row.n, data: roPilotData(L.data) });
});
router.post('/pilots/:id/export-log', (req, res) => {
  if (!pilotReader(req.user)) return res.status(403).json({ error: 'Khusus Admin Regional Office / CTR.' });
  const id = intIn(req.params.id, 1, 1e9); const card = String(req.body?.card || '');
  if (!id || !PILOT_RO_CARDS.has(card)) return res.status(400).json({ error: 'Permintaan tidak valid.' });
  if (!db.get('SELECT id FROM pilot_datasets WHERE id=?', id)) return res.status(404).json({ error: 'Dataset tidak ditemukan.' });
  audit(req, 'PILOT_EXPORT', null, { id, card, view: 'ro' }); res.json({ ok: true });
});

module.exports = router;

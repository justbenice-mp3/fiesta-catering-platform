'use client';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { computeQuoteTax } from '@/lib/quoteTax';

// ── Image map — keyed by ingredient name ─────────────────────────────────────
const INGREDIENT_IMAGES = {
  // Proteins
  'Chicken':          'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=400&q=80',
  'Steak':            'https://images.unsplash.com/photo-1558030006-450675393462?w=400&q=80',
  'Pork (Al Pastor)': 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?w=400&q=80',
  'Birria':           'https://images.unsplash.com/photo-1615870216519-2f9fa575fa5c?w=400&q=80',
  'Chicken Breast':   'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&q=80',
  'Shrimp':           'https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=400&q=80',
  'Fish (Tilapia)':   'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=400&q=80',
  'Halal Chicken':    'https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=400&q=80',
  'Halal Steak':      'https://images.unsplash.com/photo-1558030006-450675393462?w=400&q=80',
  // Add-ons
  'Fresh Guacamole':  'https://images.unsplash.com/photo-1600335895229-6e75511892c8?w=400&q=80',
  'LA Street Dogs':   'https://images.unsplash.com/photo-1619740455993-9d622fc58b6e?w=400&q=80',
  'Elotes':           'https://images.unsplash.com/photo-1601379329542-31c59347e2b0?w=400&q=80',
  'Esquites':         'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=400&q=80',
  'Aguas Frescas':    'https://images.unsplash.com/photo-1497534446932-c925b458314e?w=400&q=80',
};
const DEFAULT_PROTEIN_IMG = INGREDIENT_IMAGES['Chicken'];

// Fallback used until /api/settings/public responds (or if it ever fails) — kept identical
// to the seeded app_settings value so the disclaimer is never blank on step 4.
const DEFAULT_DEPOSIT_DISCLAIMER = '$100.00 Deposit is required to secure any service or rental date. The remaining balance is due on the day of the event, when the crew finishes serving or before if necessary.';
const TRAVEL_FEE_DISCLAIMER = 'A travel fee may apply based on your event location and will be confirmed on your final invoice.';
// Fallbacks used until the live ingredients/settings fetches resolve (or if they ever fail) —
// kept identical to the seeded DB/app_settings values so nothing is ever wrong for the brief
// loading window. The DB (ingredients.surcharge, app_settings package_price_*) is always the
// source of truth; admin edits in Menu Manager / Payment Settings take effect immediately.
const ADDON_PRICE_FALLBACKS = {
  'Fresh Guacamole': 2,
  'LA Street Dogs':  8,
  'Elotes':          5,
  'Esquites':        6,
  'Aguas Frescas':   75,
};
const PACKAGE_PRICE_FALLBACKS = { Basic: 14, Complete: 15, Supreme: 16 };

const PAYMENT_METHODS = [
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'zelle',       label: 'Zelle' },
  { value: 'venmo',       label: 'Venmo' },
  { value: 'cash',        label: 'Cash' },
  { value: 'check',       label: 'Check' },
];

function composeAddress(street, city, state, zip) {
  const cityStateZip = [city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [street, cityStateZip].filter(Boolean).join(', ');
}

// ── Fallback hardcoded protein catalogue ──────────────────────────────────────
// isBasic: true → free for up to 3 total basic count; 4th+ basic → +$1/guest
// Basic proteins support quantity (up to ×4 per type, max 4 total proteins)
const PROTEINS_DEFAULT = [
  { name: 'Chicken',          surcharge: 0.00, isBasic: true  },
  { name: 'Steak',            surcharge: 0.00, isBasic: true  },
  { name: 'Pork (Al Pastor)', surcharge: 0.00, isBasic: true  },
  { name: 'Birria',           surcharge: 2.00, isBasic: false },
  { name: 'Chicken Breast',   surcharge: 1.00, isBasic: false },
  { name: 'Shrimp',           surcharge: 2.00, isBasic: false },
  { name: 'Fish (Tilapia)',   surcharge: 2.00, isBasic: false },
  { name: 'Halal Chicken',    surcharge: 2.00, isBasic: false },
  { name: 'Halal Steak',      surcharge: 2.00, isBasic: false },
];

// ── Agua Fresca flavors ───────────────────────────────────────────────────────
const AGUA_FLAVORS = ['Horchata', 'Jamaica', 'Fresh Lemonade', 'Strawberry Lemonade', 'Sweetened Iced Tea'];

// ── Package included items ────────────────────────────────────────────────────
const PKG_INCLUDES = {
  Basic:    ['3 Protein Choices', 'Corn Tortillas', 'Salsas & Fixings'],
  Complete: ['3 Protein Choices', 'Corn Tortillas', 'Salsas & Fixings', 'Spanish Rice', 'Pinto Beans'],
  Supreme:  ['3 Protein Choices', 'Corn Tortillas', 'Salsas & Fixings', 'Spanish Rice', 'Pinto Beans', 'Fresh Quesadillas', 'Flour Tortillas'],
};

// ── Per-guest surcharge: 4th+ basic protein (by total quantity) → +$1/guest ──
function calcMeatSurcharge(proteinCounts, proteins) {
  let surcharge = 0, totalCount = 0;
  Object.entries(proteinCounts).forEach(([name, count]) => {
    const p = proteins.find(p => p.name === name);
    if (!p) return;
    if (!p.isBasic) surcharge += p.surcharge * count;
    totalCount += count;
  });
  if (totalCount >= 4) surcharge += 1;
  return surcharge;
}

export default function Home() {
  const [step, setStep]                 = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError]   = useState('');
  const [quoteId, setQuoteId]           = useState('');
  const [blockedDates, setBlockedDates] = useState([]);
  const [proteins, setProteins]         = useState(PROTEINS_DEFAULT);
  const [ingredientImages, setIngredientImages] = useState({});
  const [realtimeNotice, setRealtimeNotice] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [depositDisclaimer, setDepositDisclaimer] = useState(DEFAULT_DEPOSIT_DISCLAIMER);
  // null while not yet computed; { fee, basis, message } once the live preview resolves.
  // The actual quote submission always recomputes this server-side independently — this is
  // only ever used for the on-screen/PDF preview, never trusted as the stored value.
  const [travelFee, setTravelFee] = useState(null);
  // All add-on prices (guac/hotdogs/elotes/esquites/aguas) — always read from the DB
  // (ingredients table), never hardcoded, so admin price changes take effect immediately.
  // Aguas Frescas is billed per-jug flat; the others are per-guest.
  const [addonPrices, setAddonPrices] = useState(ADDON_PRICE_FALLBACKS);
  // Package prices (Basic/Complete/Supreme) — read from app_settings via /api/settings/public.
  const [packagePrices, setPackagePrices] = useState(PACKAGE_PRICE_FALLBACKS);
  // null = still loading; [] = loaded but empty (triggers the static fallback grid so the
  // section is never broken/blank); [...] = real photos from the DB.
  const [galleryPhotos, setGalleryPhotos] = useState(null);

  // Refs so realtime callbacks can read current values without stale closures
  const orderDateRef         = useRef('');
  const proteinCountsRef     = useRef({});
  const builderRef           = useRef(null);
  const heroVideoRef         = useRef(null);

  const [fieldErrors, setFieldErrors] = useState({});

  const [order, setOrder] = useState({
    date: '', eventZip: '', guests: 0,
    addrStreet: '', addrCity: '', addrState: 'CA', addrZip: '',
    pkg: '', pkgPrice: 0,
    proteinCounts: { 'Chicken': 1, 'Steak': 1, 'Pork (Al Pastor)': 1 },
    guac: false, hotdogs: false, elotes: false, esquites: false,
    aguasQty: 0, aguaSelectedFlavors: [],
    firstName: '', lastName: '', email: '', phone: '',
    contactTime: 'Anytime', contactMethod: 'Phone Call',
    comments: '', mailingList: true,
    preferred_time: '',
    payment_method: '',
  });

  // ── Keep refs in sync so realtime callbacks read fresh values ────────────
  useEffect(() => { orderDateRef.current = order.date; }, [order.date]);
  useEffect(() => { proteinCountsRef.current = order.proteinCounts; }, [order.proteinCounts]);

  // React sometimes drops the muted attribute on initial render, which blocks autoplay —
  // setting it imperatively on mount guarantees the browser sees the video as muted.
  useEffect(() => {
    if (heroVideoRef.current) heroVideoRef.current.muted = true;
  }, []);

  // Back-to-top button visibility
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  // ── Auto-dismiss realtime notices after 7 s ───────────────────────────────
  useEffect(() => {
    if (!realtimeNotice) return;
    const t = setTimeout(() => setRealtimeNotice(''), 7000);
    return () => clearTimeout(t);
  }, [realtimeNotice]);

  // Scroll builder card into view on every step change
  useEffect(() => {
    builderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [step]);

  // ── Fetch deposit disclaimer + package prices (editable in app_settings, not hardcoded) ─
  useEffect(() => {
    fetch('/api/settings/public')
      .then(res => res.ok ? res.json() : null)
      .then(d => {
        if (!d) return;
        if (d.deposit_balance_disclaimer) setDepositDisclaimer(d.deposit_balance_disclaimer);
        setPackagePrices(prev => ({
          Basic:    d.package_price_basic    != null ? Number(d.package_price_basic)    : prev.Basic,
          Complete: d.package_price_complete != null ? Number(d.package_price_complete) : prev.Complete,
          Supreme:  d.package_price_supreme  != null ? Number(d.package_price_supreme)  : prev.Supreme,
        }));
      })
      .catch(() => {});
  }, []);

  // ── Live travel-fee preview as the customer types a valid event ZIP ───────
  useEffect(() => {
    const zip = order.eventZip.trim();
    if (!/^\d{5}$/.test(zip)) { setTravelFee(null); return; }
    const timer = setTimeout(() => {
      fetch('/api/quotes/travel-fee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zip }),
      })
        .then(res => res.ok ? res.json() : null)
        .then(result => { if (result) setTravelFee(result); })
        .catch(() => setTravelFee({ fee: null, message: 'Travel fee calculated on final invoice.' }));
    }, 600);
    return () => clearTimeout(timer);
  }, [order.eventZip]);

  // ── Fetch homepage gallery photos ─────────────────────────────────────────
  useEffect(() => {
    if (!supabase) { setGalleryPhotos([]); return; }
    supabase.from('gallery_photos').select('*').order('sort_order').then(({ data, error }) => {
      setGalleryPhotos(error || !data ? [] : data);
    });
  }, []);

  // ── Fetch blocked dates + active ingredients from DB ─────────────────────
  useEffect(() => {
    if (!supabase) return;
    supabase.from('blocked_dates').select('date').then(({ data }) => {
      if (data) setBlockedDates(data.map(d => d.date));
    });
    supabase
      .from('ingredients')
      .select('*')
      .eq('is_active', true)
      .eq('archived', false)
      .order('display_order')
      .then(({ data }) => {
        if (data && data.length > 0) {
          const proteinRows = data.filter(i => i.category === 'protein');
          if (proteinRows.length > 0) {
            setProteins(proteinRows.map(i => ({
              name:      i.name,
              surcharge: Number(i.surcharge),
              isBasic:   !i.is_premium,
              image_url: i.image_url || null,
            })));
          }
          const imgMap = {};
          for (const i of data) {
            if (i.image_url) imgMap[i.name] = i.image_url;
          }
          setIngredientImages(imgMap);
          const addonRows = data.filter(i => i.category === 'addon');
          if (addonRows.length > 0) {
            setAddonPrices(prev => {
              const next = { ...prev };
              for (const row of addonRows) next[row.name] = Number(row.surcharge);
              return next;
            });
          }
        }
      });
  }, []);

  // ── Supabase Realtime subscriptions ──────────────────────────────────────
  useEffect(() => {
    if (!supabase) return;

    const channel = supabase
      .channel('quote-builder-sync')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'blocked_dates' }, (payload) => {
        const newDate = payload.new?.date;
        if (!newDate) return;
        setBlockedDates(prev => prev.includes(newDate) ? prev : [...prev, newDate]);
        if (orderDateRef.current === newDate) {
          setOrder(o => ({ ...o, date: '' }));
          setRealtimeNotice('This date is no longer available. Please select a new date.');
        }
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'blocked_dates' }, (payload) => {
        const removedDate = payload.old?.date;
        if (removedDate) setBlockedDates(prev => prev.filter(d => d !== removedDate));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ingredients' }, (payload) => {
        const ing = payload.new;
        if (!ing) return;

        if (ing.category === 'addon') {
          setAddonPrices(prev => ({ ...prev, [ing.name]: Number(ing.surcharge) }));
        }

        if (ing.category !== 'protein') return;

        if (!ing.is_active) {
          // Ingredient was disabled — remove from selectable list
          setProteins(prev => prev.filter(p => p.name !== ing.name));
          if (proteinCountsRef.current[ing.name]) {
            setOrder(o => {
              const next = { ...o.proteinCounts };
              delete next[ing.name];
              return { ...o, proteinCounts: next };
            });
            setRealtimeNotice(`"${ing.name}" is no longer available and has been removed from your selection.`);
          }
        } else {
          // Ingredient was re-enabled — add back if missing
          const restored = { name: ing.name, surcharge: Number(ing.surcharge), isBasic: !ing.is_premium };
          setProteins(prev => prev.find(p => p.name === restored.name) ? prev : [...prev, restored]);
        }
      })
      .subscribe((status, err) => {
        console.log('[realtime] quote-builder-sync status:', status, err ? err.message : 'ok');
      });

    return () => { supabase.removeChannel(channel); };
  }, []);

  const isSaturday  = order.date ? new Date(order.date + 'T00:00:00').getDay() === 6 : false;
  const minGuests   = isSaturday ? 50 : 30;
  const dateBlocked = blockedDates.includes(order.date);
  const todayStr    = new Date().toISOString().split('T')[0];
  const datePast    = !!order.date && order.date < todayStr;

  // ── Pricing ───────────────────────────────────────────────────────────────
  const meatSurcharge = calcMeatSurcharge(order.proteinCounts, proteins);
  const addOnPerGuest = meatSurcharge
    + (order.guac     ? addonPrices['Fresh Guacamole'] : 0)
    + (order.hotdogs  ? addonPrices['LA Street Dogs']  : 0)
    + (order.elotes   ? addonPrices['Elotes']           : 0)
    + (order.esquites ? addonPrices['Esquites']         : 0);
  const pricePerGuest   = order.pkgPrice + addOnPerGuest;
  const subtotal        = order.guests * pricePerGuest + order.aguasQty * addonPrices['Aguas Frescas'];
  const travelFeeAmount = travelFee?.fee || 0;
  // Travel fee is taxable — included in the taxable amount, not added on top after tax.
  const taxableAmount   = subtotal + travelFeeAmount;
  const tax             = computeQuoteTax(taxableAmount);
  const total           = subtotal + travelFeeAmount + tax;

  // ── Protein card handlers ─────────────────────────────────────────────────
  const handleProteinAdd = (name) => {
    setOrder(o => {
      const counts = { ...o.proteinCounts };
      const p = proteins.find(p => p.name === name);
      if (!p) return o;
      const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
      if (counts[name]) {
        // Already selected — increment if basic (max 4x per type, max 4 total)
        if (p.isBasic && counts[name] < 4 && totalCount < 4) {
          return { ...o, proteinCounts: { ...counts, [name]: counts[name] + 1 } };
        }
        return o;
      }
      // New selection — max 4 total protein count
      if (totalCount >= 4) return o;
      return { ...o, proteinCounts: { ...counts, [name]: 1 } };
    });
  };

  const handleProteinRemove = (name) => {
    setOrder(o => {
      const counts = { ...o.proteinCounts };
      if (!counts[name]) return o;
      if (counts[name] <= 1) {
        const next = { ...counts };
        delete next[name];
        return { ...o, proteinCounts: next };
      }
      return { ...o, proteinCounts: { ...counts, [name]: counts[name] - 1 } };
    });
  };

  // ── Agua flavor handlers ──────────────────────────────────────────────────
  const addAguaFlavor = (flavor) => {
    setOrder(o => {
      if (o.aguaSelectedFlavors.length >= o.aguasQty) return o;
      return { ...o, aguaSelectedFlavors: [...o.aguaSelectedFlavors, flavor] };
    });
  };

  const removeAguaFlavor = (flavor) => {
    setOrder(o => {
      const idx = [...o.aguaSelectedFlavors].lastIndexOf(flavor);
      if (idx === -1) return o;
      return { ...o, aguaSelectedFlavors: o.aguaSelectedFlavors.filter((_, i) => i !== idx) };
    });
  };

  const aguaFlavorCounts = order.aguaSelectedFlavors.reduce((acc, f) => {
    acc[f] = (acc[f] || 0) + 1;
    return acc;
  }, {});
  const totalFlavorPicked = order.aguaSelectedFlavors.length;

  // ── Navigation ────────────────────────────────────────────────────────────
  const handleStep1Next = () => {
    if (!order.date)              return alert('Please select your event date.');
    if (datePast)                 return alert('Please select a date that is today or in the future.');
    if (dateBlocked)              return alert('Sorry, that date is not available. Please choose a different date.');
    if (!/^\d{5}$/.test(order.eventZip.trim())) return alert('Please enter a valid 5-digit event ZIP code.');
    if (order.guests < minGuests) return alert(`Minimum for this date is ${minGuests} guests.`);
    setStep(2);
  };

  const handleStep2Next = () => {
    if (!order.pkg)                                return alert('Please select a service package.');
    if (Object.keys(order.proteinCounts).length < 1) return alert('Please select at least one protein.');
    setStep(3);
  };

  // ── PDF estimate (no submission) ─────────────────────────────────────────
  const handleDownloadPDF = async () => {
    const { default: jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    const left = 20;
    let y = 20;

    const ln = (txt, size = 10, style = 'normal', color = [30, 20, 15]) => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setFontSize(size); doc.setFont('helvetica', style); doc.setTextColor(...color);
      doc.text(String(txt), left, y); y += size * 0.45 + 5;
    };
    const hr = () => {
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setDrawColor(250, 200, 150); doc.setLineWidth(0.4); doc.line(left, y, 190, y); y += 5;
    };

    // Orange filled banner header
    doc.setFillColor(234, 88, 12);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setFontSize(18); doc.setFont('helvetica', 'bold'); doc.setTextColor(255, 255, 255);
    doc.text('FIESTA CATERING CO.', 105, 13, { align: 'center' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text('fiestacatering.example  -  (555) 123-4567  -  hello@fiestacatering.example', 105, 21, { align: 'center' });
    doc.text('Anaheim, CA  -  Serving Orange County', 105, 28, { align: 'center' });
    y = 42;

    ln('QUOTE ESTIMATE', 13, 'bold');
    ln(`Reference: ${quoteId || 'ESTIMATE'}`, 9, 'normal', [130, 100, 85]);
    ln(`Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, 9, 'normal', [130, 100, 85]);
    hr();

    if (order.firstName || order.lastName || order.email || order.phone) {
      ln('CUSTOMER', 8, 'bold', [87, 72, 65]);
      if (order.firstName || order.lastName) ln(`${order.firstName} ${order.lastName}`.trim());
      if (order.email) ln(order.email);
      if (order.phone) ln(order.phone);
      y += 2; hr();
    }

    ln('EVENT DETAILS', 8, 'bold', [87, 72, 65]);
    ln(`Date: ${order.date}  |  Zip: ${order.eventZip}  |  Guests: ${order.guests}`);
    ln(`Package: ${order.pkg} - $${order.pkgPrice}/guest`);
    (PKG_INCLUDES[order.pkg] || []).forEach(item => ln(`  - ${item}`, 9, 'normal', [110, 140, 110]));
    y += 2;
    ln('PROTEINS', 8, 'bold', [87, 72, 65]);
    Object.entries(order.proteinCounts).forEach(([name, count]) => {
      const p = proteins.find(pp => pp.name === name);
      const note = p && !p.isBasic ? ` (+$${p.surcharge.toFixed(2)}/guest)` : '';
      ln(`  - ${name}${count > 1 ? ` x${count}` : ''}${note}`);
    });
    const pdfTotalCount = Object.entries(order.proteinCounts).reduce((sum, [, cnt]) => sum + cnt, 0);
    if (pdfTotalCount >= 4) ln('  * 4th protein surcharge: +$1.00/guest', 9, 'italic', [234, 88, 12]);
    y += 2;
    const pdfAddons = [
      order.guac     && `Fresh Guacamole (+$${addonPrices['Fresh Guacamole'].toFixed(2)}/guest)`,
      order.hotdogs  && `LA Street Dogs (+$${addonPrices['LA Street Dogs'].toFixed(2)}/guest)`,
      order.elotes   && `Elotes (+$${addonPrices['Elotes'].toFixed(2)}/guest)`,
      order.esquites && `Esquites (+$${addonPrices['Esquites'].toFixed(2)}/guest)`,
      order.aguasQty > 0 && `Aguas Frescas x${order.aguasQty} jug${order.aguasQty > 1 ? 's' : ''} ($${(order.aguasQty * addonPrices['Aguas Frescas']).toFixed(2)} flat)`,
    ].filter(Boolean);
    if (pdfAddons.length) {
      ln('ADD-ONS', 8, 'bold', [87, 72, 65]);
      pdfAddons.forEach(a => ln(`  - ${a}`));
      y += 2;
    }
    hr();
    ln('PRICING', 8, 'bold', [87, 72, 65]);
    ln(`Subtotal:          $${subtotal.toFixed(2)}`);
    if (travelFee?.fee != null) ln(`Est. Travel Fee:   $${travelFee.fee.toFixed(2)}`);
    ln(`Est. Tax (7.75%):  $${tax.toFixed(2)}`);
    if (y > 270) { doc.addPage(); y = 20; }
    doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(234, 88, 12);
    doc.text(`ESTIMATED TOTAL:   $${total.toFixed(2)}`, left, y); y += 16;
    if (y > 270) { doc.addPage(); y = 20; }
    doc.setFontSize(8); doc.setFont('helvetica', 'italic'); doc.setTextColor(150, 130, 120);
    doc.text('ESTIMATE ONLY - This quote is not a final invoice. Actual pricing may vary.', left, y); y += 5;
    doc.text('A final contract will be provided upon booking. Tax rate is approximate.', left, y);

    doc.save(`fiesta-catering-estimate-${quoteId || Date.now()}.pdf`);
  };

  // ── Submit → API ──────────────────────────────────────────────────────────
  const handleSubmitQuote = async () => {
    const errors = {};
    if (!order.firstName.trim()) errors.firstName = true;
    if (!order.lastName.trim())  errors.lastName  = true;
    if (!order.email.trim())     errors.email     = true;
    if (!order.phone.trim())     errors.phone     = true;
    if (!order.addrStreet.trim()) errors.addrStreet = true;
    if (!order.addrCity.trim())   errors.addrCity   = true;
    if (!order.addrState.trim())  errors.addrState  = true;
    if (!/^\d{5}$/.test(order.addrZip.trim())) errors.addrZip = true;
    if (!order.preferred_time)   errors.preferred_time = true;
    if (!order.payment_method)   errors.payment_method = true;
    if (Object.keys(errors).length > 0) { setFieldErrors(errors); return; }
    setFieldErrors({});
    setSubmitError('');
    setIsSubmitting(true);

    const proteinEntries = Object.entries(order.proteinCounts);
    const formatP = ([name, count]) => count > 1 ? `${name} (x${count})` : name;
    const [p1e, p2e, p3e, p4e] = proteinEntries;

    const formatFlavors = (arr) => {
      if (!arr.length) return null;
      const counts = {};
      arr.forEach(f => { counts[f] = (counts[f] || 0) + 1; });
      return Object.entries(counts).map(([f, c]) => c > 1 ? `${c}x ${f}` : f).join(', ');
    };

    const fullName = `${order.firstName} ${order.lastName}`.trim();
    const payload = {
      quote_id:      quoteId,
      first_name:    order.firstName,
      last_name:     order.lastName,
      customer_name: fullName,
      email:         order.email,
      phone:         order.phone,
      event_date:    order.date,
      // event_city is no longer collected (event ZIP replaces it for location purposes) —
      // quotes.event_city is NOT NULL with no default, so this still has to be sent as a
      // value; an explicit empty string rather than omitting the field entirely.
      event_city:    '',
      event_zip:     order.eventZip,
      event_address: composeAddress(order.addrStreet.trim(), order.addrCity.trim(), order.addrState.trim(), order.addrZip.trim()),
      guest_count:   order.guests,
      package_name:  order.pkg,
      package_price: order.pkgPrice,
      meat_1: p1e ? formatP(p1e) : '',
      meat_2: p2e ? formatP(p2e) : '',
      meat_3: p3e ? formatP(p3e) : '',
      meat_4: p4e ? formatP(p4e) : null,
      guac:          order.guac,
      hotdogs:       order.hotdogs,
      elotes:        order.elotes,
      esquites:      order.esquites,
      aguas_qty:     order.aguasQty,
      agua_flavors:  formatFlavors(order.aguaSelectedFlavors),
      contact_time:  order.contactTime,
      contact_method: order.contactMethod,
      comments:      order.comments || null,
      mailing_list:  order.mailingList,
      preferred_time: order.preferred_time || null,
      payment_method: order.payment_method,
      subtotal: parseFloat(subtotal.toFixed(2)),
      tax:      parseFloat(tax.toFixed(2)),
      total:    parseFloat(total.toFixed(2)),
    };

    try {
      const res = await fetch('/api/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let body = null;
        try { body = await res.json(); } catch {}
        const message = res.status === 429
          ? 'Too many requests, please wait a moment and try again.'
          : (body?.error || 'Something went wrong submitting your request. Please try again.');
        console.error('Quote API error:', res.status, body);
        setSubmitError(message);
        setIsSubmitting(false);
        return;
      }
      setTimeout(() => setStep(5), 800);
    } catch (err) {
      console.error('Quote submission error:', err);
      setSubmitError('Something went wrong submitting your request. Please check your connection and try again.');
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setStep(1); setIsSubmitting(false); setSubmitError('');
    setOrder(o => ({
      ...o,
      date: '', eventZip: '', guests: 0,
      addrStreet: '', addrCity: '', addrState: 'CA', addrZip: '',
      pkg: '', pkgPrice: 0,
      proteinCounts: { 'Chicken': 1, 'Steak': 1, 'Pork (Al Pastor)': 1 },
      guac: false, hotdogs: false, elotes: false, esquites: false,
      aguasQty: 0, aguaSelectedFlavors: [], comments: '',
    }));
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <main>

      {/* ── Realtime notice toast ──────────────────────────────────────────── */}
      {realtimeNotice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-amber-600 text-white px-6 py-3 rounded-xl shadow-2xl text-sm font-semibold flex items-center gap-3 max-w-md w-full mx-4 animate-[fadeIn_0.3s_ease-in-out]">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>
          <span>{realtimeNotice}</span>
          <button onClick={() => setRealtimeNotice('')} className="ml-auto text-white/70 hover:text-white text-lg leading-none">×</button>
        </div>
      )}

      {/* ── Navbar (static — scrolls away with the page) ─────────────────────── */}
      <header className="bg-[#ea580c] border-b-2 border-[#c2410c] shadow-md">
        <div className="max-w-6xl mx-auto px-6 py-3 flex justify-center items-center">
          <a href="#">
            <img
              src="/images/logo.png"
              alt="Fiesta Catering Co."
              className="h-20 sm:h-24 w-auto object-contain"
            />
          </a>
        </div>
      </header>

      {/* ── Hero — full-width background video ─────────────────────────────── */}
      <section className="relative min-h-[700px] h-[90vh] flex items-center overflow-hidden bg-[#1f140f]">
        {/* Dark gradient fallback — sits behind the video; only visible if the video fails to load (onError hides it) */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#1f140f] via-[#3a1f0f] to-[#1f140f] z-0" />
        <video
          ref={heroVideoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          controls={false}
          poster="/images/gallery-1.jpg"
          className="absolute inset-0 w-full h-full object-cover z-0"
          style={{ filter: 'brightness(1.0) contrast(1.05) saturate(1.1)' }}
          onError={e => { e.currentTarget.style.display = 'none'; }}
        >
          <source src="/images/hero-video.mp4" type="video/mp4" />
        </video>
        {/* Gradient overlay — deeper/richer look, darker behind the centered headline text */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/40 to-black/30 z-[1]" />

        <div className="max-w-6xl mx-auto px-6 w-full z-10">
          <div className="flex flex-col items-center text-center text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]">
            <h1 className="text-6xl md:text-7xl font-bold mb-6 leading-tight tracking-tighter">
              Real street tacos.<br />For your event.
            </h1>
            <p className="text-2xl md:text-3xl max-w-3xl mb-12 font-bold leading-normal">
              Fresh, made-to-order tacos, quesadillas, and more – grilled live at your venue. Packages from ${Math.min(packagePrices.Basic, packagePrices.Complete, packagePrices.Supreme)}/guest. English & Spanish Service.
            </p>
            <div className="flex flex-col sm:flex-row gap-6">
              <a href="#quote"   className="bg-[#ea580c] text-white px-10 py-5 rounded-xl font-bold shadow-2xl hover:bg-[#c2410c] text-center transition text-xl">Build Instant Quote</a>
              <a href="#contact" className="bg-white text-[#ea580c] border-2 border-[#ea580c] px-10 py-5 rounded-xl font-bold hover:bg-orange-50 text-center transition text-xl">Contact Us Now</a>
            </div>
          </div>
        </div>
      </section>

      {/* Ticker — two identical groups so the loop reset is invisible (group 2 lands exactly where group 1 started) */}
      <div className="overflow-hidden flex bg-white py-5 font-bold text-2xl border-b border-[#fce7d2] text-[#ea580c]">
        <div className="flex w-max shrink-0 animate-[scroll_35s_linear_infinite]">
          <div className="flex gap-8 pr-8 shrink-0 whitespace-nowrap">
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
          </div>
          <div className="flex gap-8 pr-8 shrink-0 whitespace-nowrap" aria-hidden="true">
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
            <span>Real street tacos. For your event. English &amp; Spanish Service.</span>
          </div>
        </div>
        <style dangerouslySetInnerHTML={{ __html: `@keyframes scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }` }} />
      </div>

      {/* ── Quote Builder ─────────────────────────────────────────────────── */}
      <section id="quote" ref={builderRef} className="py-20 max-w-5xl mx-auto px-6 mb-10">
        <div className="text-center mb-10">
          <h2 className="text-4xl font-bold text-[#1f140f] mb-4">Build Your Custom Quote</h2>
          <p className="text-[#574841] text-lg">Select your options below to get an instant estimate.</p>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl border border-[#fce7d2] overflow-hidden">
          {/* Progress */}
          <div className="flex bg-[#fffaf5] border-b border-[#fce7d2]">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className={`flex-1 text-center py-4 font-bold text-sm sm:text-base transition ${step >= n ? 'text-[#ea580c] border-b-4 border-[#ea580c]' : 'text-gray-400'}`}>
                Step {n}
              </div>
            ))}
          </div>

          <div className="p-8 md:p-12 bg-[#fffdfa]">

            {/* ── Step 1: Event Basics ──────────────────────────────────────── */}
            {step === 1 && (
              <div className="animate-[fadeIn_0.3s_ease-in-out]">
                <h3 className="text-3xl font-bold text-[#1f140f] mb-2 text-center">Event Basics</h3>
                <p className="text-center text-gray-500 mb-8">Let's start with the where, when, and how many.</p>

                <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
                  <div className="flex flex-col">
                    <label className="font-bold text-[#1f140f] mb-2">Event Date</label>
                    <input
                      type="date" value={order.date} min={todayStr}
                      onChange={e => setOrder({ ...order, date: e.target.value })}
                      className={`w-full text-lg p-4 border-2 rounded-xl focus:outline-none focus:border-[#ea580c] ${(dateBlocked || datePast) ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`}
                    />
                    {datePast && <p className="text-xs mt-2 text-red-500 font-bold">Please select a date that is today or in the future.</p>}
                    {!datePast && dateBlocked && <p className="text-xs mt-2 text-red-500 font-bold">This date is not available.</p>}
                  </div>
                  <div className="flex flex-col">
                    <label className="font-bold text-[#1f140f] mb-2">Event ZIP Code</label>
                    <input
                      type="text" inputMode="numeric" maxLength={5} placeholder="e.g. 92805" value={order.eventZip}
                      onChange={e => setOrder({ ...order, eventZip: e.target.value.replace(/\D/g, '').slice(0, 5) })}
                      className="w-full text-lg p-4 border-2 border-[#fce7d2] rounded-xl focus:outline-none focus:border-[#ea580c]"
                    />
                    <p className="text-xs mt-2 text-gray-400">Used to estimate travel fees.</p>
                  </div>
                  <div className="flex flex-col">
                    <label className="font-bold text-[#1f140f] mb-2">Guest Count</label>
                    <input
                      type="number" min={0} value={order.guests}
                      onChange={e => {
                        const v = parseInt(e.target.value, 10);
                        setOrder({ ...order, guests: isNaN(v) ? 0 : Math.max(0, v) });
                      }}
                      className="w-full text-lg p-4 border-2 border-[#fce7d2] rounded-xl focus:outline-none focus:border-[#ea580c]"
                    />
                    <p className={`text-xs mt-2 ${order.guests < minGuests ? 'text-red-500 font-bold' : 'text-gray-500'}`}>
                      Minimum for this date: {minGuests}
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex justify-end max-w-4xl mx-auto">
                  <button
                    onClick={handleStep1Next}
                    disabled={!order.date || dateBlocked || datePast || !/^\d{5}$/.test(order.eventZip.trim()) || order.guests < minGuests}
                    className="bg-[#ea580c] text-white px-12 py-4 rounded-xl font-bold text-lg hover:bg-[#c2410c] shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >Continue</button>
                </div>
              </div>
            )}

            {/* ── Step 2: Package + Protein Cards ──────────────────────────── */}
            {step === 2 && (
              <div className="animate-[fadeIn_0.3s_ease-in-out]">
                <h3 className="text-3xl font-bold text-[#1f140f] mb-8 text-center">Select your package</h3>
                <div className="grid md:grid-cols-3 gap-6 mb-10">
                  {[
                    { id: 'Basic',    price: packagePrices.Basic,    desc: '3 Meats, Corn Tortillas, Salsas & Fixings' },
                    { id: 'Complete', price: packagePrices.Complete, desc: 'Basic + Spanish Rice & Pinto Beans' },
                    { id: 'Supreme',  price: packagePrices.Supreme,  desc: 'Complete + Quesadillas & Flour Tortillas' },
                  ].map(pkg => (
                    <div
                      key={pkg.id}
                      onClick={() => setOrder({ ...order, pkg: pkg.id, pkgPrice: pkg.price })}
                      className={`cursor-pointer p-6 rounded-2xl border-2 transition ${order.pkg === pkg.id ? 'border-[#ea580c] bg-orange-50 shadow-md' : 'border-[#fce7d2] hover:border-gray-400 bg-white'}`}
                    >
                      <h4 className="text-2xl font-bold text-[#1f140f] mb-2">{pkg.id}</h4>
                      <p className="text-[#ea580c] font-bold text-lg mb-3">${pkg.price}/guest</p>
                      <p className="text-sm text-gray-600">{pkg.desc}</p>
                    </div>
                  ))}
                </div>

                {order.pkg && (
                  <div className="pt-8 border-t border-[#fce7d2] animate-[fadeIn_0.3s_ease-in-out]">
                    <h3 className="text-2xl font-bold text-[#1f140f] mb-1 text-center">Choose your Proteins</h3>
                    <p className="text-center text-gray-500 text-sm mb-2">
                      Max 4 proteins total. Basic proteins (Chicken, Steak, Al Pastor) can be selected up to ×4.
                    </p>
                    <p className="text-center text-xs text-[#ea580c] font-bold mb-6 bg-orange-50 py-2 px-4 rounded-lg max-w-2xl mx-auto border border-orange-100">
                      First 3 proteins are included. The 4th protein (any kind) adds +$1.00/guest. Premium proteins add their own surcharge.
                    </p>

                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 max-w-4xl mx-auto">
                      {proteins.map(p => {
                        const count      = order.proteinCounts[p.name] || 0;
                        const selected   = count > 0;
                        const totalCount = Object.values(order.proteinCounts).reduce((a, b) => a + b, 0);
                        const disabled   = !selected && totalCount >= 4;
                        const imgSrc   = p.image_url || INGREDIENT_IMAGES[p.name] || DEFAULT_PROTEIN_IMG;
                        return (
                          <div
                            key={p.name}
                            className={`relative rounded-2xl overflow-hidden border-2 transition ${
                              selected  ? 'border-[#ea580c] shadow-md ring-2 ring-[#ea580c]/30' :
                              disabled  ? 'border-gray-200 opacity-40 cursor-not-allowed' :
                                          'border-[#fce7d2] hover:border-gray-400 cursor-pointer'
                            }`}
                          >
                            {/* Lean badge — lean proteins */}
                            {['Chicken Breast', 'Shrimp', 'Fish (Tilapia)'].includes(p.name) && (
                              <div className="absolute top-1 left-1 z-10 bg-green-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                                Lean
                              </div>
                            )}
                            {/* Quantity badge */}
                            {count > 1 && (
                              <div className="absolute top-1 left-1 z-10 bg-[#ea580c] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                                ×{count}
                              </div>
                            )}
                            {/* Selected checkmark */}
                            {selected && (
                              <div className="absolute top-1 right-1 z-10 w-5 h-5 bg-[#ea580c] rounded-full flex items-center justify-center">
                                <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"/></svg>
                              </div>
                            )}
                            {/* Card click → add / increment */}
                            <div onClick={() => !disabled && handleProteinAdd(p.name)}>
                              <img src={imgSrc} alt={p.name} className="w-full h-20 object-cover" />
                              <div className="p-2 bg-white">
                                <p className="text-xs font-bold text-[#1f140f] leading-tight">{p.name}</p>
                                <div className="flex items-center justify-between mt-0.5">
                                  {!p.isBasic
                                    ? <p className="text-xs text-[#ea580c] font-semibold">+${p.surcharge.toFixed(2)}/guest</p>
                                    : <p className="text-xs text-gray-400">Basic{p.isBasic && selected && count < 4 ? ' · click +' : ''}</p>
                                  }
                                  {/* Minus button for selected proteins */}
                                  {selected && (
                                    <button
                                      onClick={e => { e.stopPropagation(); handleProteinRemove(p.name); }}
                                      className="w-5 h-5 rounded bg-gray-100 hover:bg-red-100 hover:text-red-600 text-gray-500 font-bold text-sm flex items-center justify-center transition leading-none"
                                      title="Remove"
                                    >−</button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 text-center">
                      <p className="text-sm text-gray-500">
                        Selected:{' '}
                        <span className="font-bold text-[#1f140f]">
                          {Object.entries(order.proteinCounts)
                            .map(([name, count]) => count > 1 ? `${name} ×${count}` : name)
                            .join(', ') || 'None'}
                        </span>
                        {Object.values(order.proteinCounts).reduce((a, b) => a + b, 0) >= 4 && (
                          <span className="text-amber-600 ml-2">(max 4 proteins reached)</span>
                        )}
                      </p>
                      {meatSurcharge > 0 && (
                        <p className="text-sm text-[#ea580c] font-bold mt-1">Protein surcharge: +${meatSurcharge.toFixed(2)}/guest</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-12 flex justify-between">
                  <button onClick={() => setStep(1)} className="text-[#574841] font-bold hover:text-[#ea580c]">← Back</button>
                  <button onClick={handleStep2Next} className="bg-[#ea580c] text-white px-10 py-3 rounded-xl font-bold hover:bg-[#c2410c] shadow-lg transition">Continue</button>
                </div>
              </div>
            )}

            {/* ── Step 3: Add-Ons ──────────────────────────────────────────── */}
            {step === 3 && (
              <div className="animate-[fadeIn_0.3s_ease-in-out]">
                <h3 className="text-3xl font-bold text-[#1f140f] mb-2 text-center">Add a little extra</h3>
                <p className="text-center text-gray-500 mb-2">Elevate your taco experience with our premium add-ons.</p>
                <p className="text-center text-xs font-bold text-[#ea580c] mb-8 bg-orange-50 py-2 px-4 rounded-lg max-w-2xl mx-auto border border-orange-100">
                  All add-ons are portioned at 1 serving per guest. Need extra? Let us know in the comments!
                </p>

                <div className="grid md:grid-cols-2 gap-6 mb-8">
                  {[
                    { key: 'guac',     label: 'Fresh Guacamole',      desc: 'Made fresh daily.',                                   dbName: 'Fresh Guacamole' },
                    { key: 'hotdogs',  label: 'LA Style Street Dogs', desc: 'Bacon-wrapped, mayo, ketchup, mustard, bell peppers.', dbName: 'LA Street Dogs' },
                    { key: 'elotes',   label: 'Elotes (On the cob)',  desc: 'Street corn, mayo, butter, cotija cheese, tajin.',    dbName: 'Elotes' },
                    { key: 'esquites', label: 'Esquites (In a cup)',  desc: 'Street corn, mayo, butter, cotija cheese, tajin.',    dbName: 'Esquites' },
                  ].map(({ key, label, desc, dbName }) => (
                    <label key={key} className={`cursor-pointer flex flex-col rounded-2xl border-2 transition overflow-hidden bg-white ${order[key] ? 'border-[#ea580c] shadow-md ring-2 ring-[#ea580c]/20' : 'border-[#fce7d2]'}`}>
                      <img src={ingredientImages[dbName] || INGREDIENT_IMAGES[dbName]} alt={label} className="w-full h-40 object-cover" />
                      <div className="p-5 flex justify-between items-start">
                        <div>
                          <h4 className="text-xl font-bold text-[#1f140f]">{label}</h4>
                          <p className="text-[#ea580c] font-bold mb-1">+${addonPrices[dbName].toFixed(2)} / guest</p>
                          <p className="text-xs text-gray-500 max-w-[200px]">{desc}</p>
                        </div>
                        <input type="checkbox" checked={order[key]} onChange={e => setOrder({ ...order, [key]: e.target.checked })} className="w-6 h-6 accent-[#ea580c] mt-1" />
                      </div>
                    </label>
                  ))}
                </div>

                {/* Aguas Frescas */}
                <div className={`rounded-2xl border-2 transition overflow-hidden bg-white ${order.aguasQty > 0 ? 'border-[#ea580c] shadow-md ring-2 ring-[#ea580c]/20' : 'border-[#fce7d2]'}`}>
                  <div className="flex flex-col md:flex-row">
                    <img
                      src={ingredientImages['Aguas Frescas'] || INGREDIENT_IMAGES['Aguas Frescas']}
                      alt="Aguas Frescas"
                      className="w-full md:w-1/3 h-48 md:h-auto object-cover"
                    />
                    <div className="p-6 md:p-8 flex-grow flex flex-col justify-center">
                      <div className="flex justify-between items-center mb-4">
                        <div>
                          <h4 className="text-xl font-bold text-[#1f140f]">Aguas Frescas (5 Gallon Jugs)</h4>
                          <p className="text-[#ea580c] font-bold mt-1">${addonPrices['Aguas Frescas'].toFixed(2)} per jug, flat <span className="text-gray-500 text-sm font-normal">(Includes cups)</span></p>
                        </div>
                        <div className="flex flex-col items-center">
                          <label className="text-xs font-bold text-gray-500 mb-1">Qty of Jugs</label>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setOrder(o => ({
                                ...o,
                                aguasQty: Math.max(0, o.aguasQty - 1),
                                aguaSelectedFlavors: o.aguaSelectedFlavors.slice(0, Math.max(0, o.aguasQty - 1)),
                              }))}
                              className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 font-bold text-lg flex items-center justify-center"
                            >-</button>
                            <span className="font-bold text-xl w-6 text-center">{order.aguasQty}</span>
                            <button
                              onClick={() => setOrder(o => ({ ...o, aguasQty: o.aguasQty + 1 }))}
                              className="w-8 h-8 rounded bg-gray-100 hover:bg-gray-200 font-bold text-lg flex items-center justify-center"
                            >+</button>
                          </div>
                        </div>
                      </div>

                      {/* Flavor selection cards */}
                      {order.aguasQty > 0 && (
                        <div className="mt-4 pt-4 border-t border-orange-100 animate-[fadeIn_0.3s_ease-in-out]">
                          <div className="flex items-center justify-between mb-3">
                            <p className="text-sm font-bold text-[#1f140f]">Select Flavors</p>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${totalFlavorPicked === order.aguasQty ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-[#ea580c]'}`}>
                              {totalFlavorPicked}/{order.aguasQty} assigned
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {AGUA_FLAVORS.map(flavor => {
                              const cnt = aguaFlavorCounts[flavor] || 0;
                              const canAdd = totalFlavorPicked < order.aguasQty;
                              return (
                                <div key={flavor} className={`rounded-xl border-2 p-3 flex flex-col items-center gap-2 transition ${cnt > 0 ? 'border-[#ea580c] bg-orange-50' : 'border-gray-200 bg-white'}`}>
                                  <p className="text-xs font-bold text-center text-[#1f140f] leading-tight">{flavor}</p>
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => removeAguaFlavor(flavor)}
                                      disabled={cnt === 0}
                                      className="w-6 h-6 rounded bg-gray-100 hover:bg-red-100 hover:text-red-600 font-bold text-base flex items-center justify-center disabled:opacity-30 transition leading-none"
                                    >−</button>
                                    <span className="text-sm font-bold text-[#1f140f] w-4 text-center">{cnt}</span>
                                    <button
                                      onClick={() => addAguaFlavor(flavor)}
                                      disabled={!canAdd}
                                      className="w-6 h-6 rounded bg-orange-100 hover:bg-orange-200 text-[#ea580c] font-bold text-base flex items-center justify-center disabled:opacity-30 transition leading-none"
                                    >+</button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {totalFlavorPicked > 0 && (
                            <p className="text-xs text-gray-400 mt-2 italic">
                              {Object.entries(aguaFlavorCounts).map(([f, c]) => c > 1 ? `${c}x ${f}` : f).join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-12 flex justify-between">
                  <button onClick={() => setStep(2)} className="text-[#574841] font-bold hover:text-[#ea580c]">← Back</button>
                  <button
                    onClick={() => {
                      const ts = Date.now().toString().slice(-5);
                      const rnd = Math.floor(10 + Math.random() * 89);
                      setQuoteId(`Q-${ts}${rnd}`);
                      setStep(4);
                    }}
                    className="bg-[#ea580c] text-white px-10 py-3 rounded-xl font-bold hover:bg-[#c2410c] shadow-lg transition"
                  >Review Order</button>
                </div>
              </div>
            )}

            {/* ── Step 4: Contact & Review ──────────────────────────────────── */}
            {step === 4 && (
              <div className="animate-[fadeIn_0.3s_ease-in-out]">
                <div className="grid md:grid-cols-2 gap-12">

                  {/* Summary */}
                  <div className="bg-[#fffaf5] p-8 rounded-2xl border border-[#fce7d2]">
                    <h3 className="text-2xl font-bold text-[#1f140f] mb-6">Quote Summary</h3>
                    <div className="space-y-3 text-[#574841] mb-6 pb-6 border-b border-[#fce7d2] text-sm">
                      <Row label="Date"    value={order.date} />
                      <Row label="Event ZIP" value={order.eventZip} />
                      {order.addrStreet && <Row label="Address" value={composeAddress(order.addrStreet, order.addrCity, order.addrState, order.addrZip)} />}
                      {order.preferred_time && <Row label="Preferred Time" value={`${order.preferred_time} (subject to confirmation)`} />}
                      <Row label="Guests"  value={order.guests} />
                      <Row label="Package" value={`${order.pkg} ($${order.pkgPrice}/guest)`} />
                      {(PKG_INCLUDES[order.pkg] || []).length > 0 && (
                        <div className="ml-4 mt-1 space-y-0.5">
                          {(PKG_INCLUDES[order.pkg] || []).map(item => (
                            <div key={item} className="flex items-center gap-1.5 text-xs text-gray-500">
                              <svg className="w-3 h-3 text-[#ea580c] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                              {item}
                            </div>
                          ))}
                        </div>
                      )}
                      <div>
                        <span className="font-bold">Proteins:</span>
                        <p className="italic text-xs mt-0.5">
                          {Object.entries(order.proteinCounts)
                            .map(([name, count]) => count > 1 ? `${name} ×${count}` : name)
                            .join(', ')}
                          {meatSurcharge > 0 && <span className="text-[#ea580c] font-bold not-italic"> (+${meatSurcharge.toFixed(2)}/guest)</span>}
                        </p>
                      </div>
                      {order.guac     && <Row label="+ Guacamole"     value={`$${addonPrices['Fresh Guacamole'].toFixed(2)}/guest`} />}
                      {order.hotdogs  && <Row label="+ LA Street Dogs" value={`$${addonPrices['LA Street Dogs'].toFixed(2)}/guest`} />}
                      {order.elotes   && <Row label="+ Elotes"         value={`$${addonPrices['Elotes'].toFixed(2)}/guest`} />}
                      {order.esquites && <Row label="+ Esquites"       value={`$${addonPrices['Esquites'].toFixed(2)}/guest`} />}
                      {order.aguasQty > 0 && (
                        <div>
                          <Row label={`Aguas Frescas (${order.aguasQty} Jug${order.aguasQty > 1 ? 's' : ''})`} value={`$${(order.aguasQty * addonPrices['Aguas Frescas']).toFixed(2)} flat`} />
                          {totalFlavorPicked > 0 && (
                            <p className="text-xs text-gray-500 italic">
                              Flavors: {Object.entries(aguaFlavorCounts).map(([f, c]) => c > 1 ? `${c}x ${f}` : f).join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 text-sm font-medium mb-4">
                      <Row label="Subtotal"         value={`$${subtotal.toFixed(2)}`} />
                      {travelFee?.fee != null && (
                        <Row label="Est. Travel Fee" value={`$${travelFee.fee.toFixed(2)}`} />
                      )}
                      <Row label="Est. Tax (7.75%)" value={`$${tax.toFixed(2)}`} />
                    </div>
                    {travelFee && (
                      <p className="text-xs text-gray-400 italic mb-3">
                        {travelFee.fee != null
                          ? 'Est. Travel Fee — included above, may be refined on your final invoice.'
                          : travelFee.message || 'Travel fee calculated on final invoice.'}
                      </p>
                    )}
                    <div className="flex justify-between items-center text-xl font-bold text-[#1f140f] pt-4 border-t border-[#fce7d2]">
                      <span>Estimated Total:</span>
                      <span className="text-[#ea580c]">${total.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Contact inputs */}
                  <div className="flex flex-col gap-4">
                    <h3 className="text-2xl font-bold text-[#1f140f] mb-2">Your Details</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <input type="text" placeholder="First Name *" value={order.firstName}
                        onChange={e => { setOrder({ ...order, firstName: e.target.value }); setFieldErrors(f => ({ ...f, firstName: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.firstName ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                      <input type="text" placeholder="Last Name *" value={order.lastName}
                        onChange={e => { setOrder({ ...order, lastName: e.target.value }); setFieldErrors(f => ({ ...f, lastName: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.lastName ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <input type="email" placeholder="Email Address *" value={order.email}
                        onChange={e => { setOrder({ ...order, email: e.target.value }); setFieldErrors(f => ({ ...f, email: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.email ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                      <input type="tel" placeholder="Phone Number *" value={order.phone}
                        onChange={e => { setOrder({ ...order, phone: e.target.value }); setFieldErrors(f => ({ ...f, phone: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.phone ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                    </div>
                    <input type="text" placeholder="Street Address *"
                      value={order.addrStreet}
                      onChange={e => { setOrder({ ...order, addrStreet: e.target.value }); setFieldErrors(f => ({ ...f, addrStreet: false })); }}
                      className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.addrStreet ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                    <div className="grid grid-cols-3 gap-4">
                      <input type="text" placeholder="City *"
                        value={order.addrCity}
                        onChange={e => { setOrder({ ...order, addrCity: e.target.value }); setFieldErrors(f => ({ ...f, addrCity: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.addrCity ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                      <input type="text" placeholder="State *" maxLength={2}
                        value={order.addrState}
                        onChange={e => { setOrder({ ...order, addrState: e.target.value.toUpperCase() }); setFieldErrors(f => ({ ...f, addrState: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.addrState ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                      <input type="text" placeholder="ZIP Code *" inputMode="numeric" maxLength={5}
                        value={order.addrZip}
                        onChange={e => { setOrder({ ...order, addrZip: e.target.value.replace(/\D/g, '').slice(0, 5) }); setFieldErrors(f => ({ ...f, addrZip: false })); }}
                        className={`w-full p-4 rounded-xl border focus:outline-none focus:border-[#ea580c] ${fieldErrors.addrZip ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <select value={order.contactTime} onChange={e => setOrder({ ...order, contactTime: e.target.value })} className="w-full p-4 rounded-xl border border-[#fce7d2] bg-white focus:outline-none focus:border-[#ea580c] text-[#1f140f]">
                        <option value="Anytime">Best time to contact?</option>
                        <option value="Morning">Morning</option>
                        <option value="Afternoon">Afternoon</option>
                        <option value="Evening">Evening</option>
                      </select>
                      <select value={order.contactMethod} onChange={e => setOrder({ ...order, contactMethod: e.target.value })} className="w-full p-4 rounded-xl border border-[#fce7d2] bg-white focus:outline-none focus:border-[#ea580c] text-[#1f140f]">
                        <option value="Phone Call">Phone Call</option>
                        <option value="Text Message">Text Message</option>
                        <option value="Email">Email</option>
                      </select>
                    </div>
                    <select value={order.preferred_time} onChange={e => { setOrder({ ...order, preferred_time: e.target.value }); setFieldErrors(f => ({ ...f, preferred_time: false })); }} className={`w-full p-4 rounded-xl border bg-white focus:outline-none focus:border-[#ea580c] text-[#1f140f] ${fieldErrors.preferred_time ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`}>
                      <option value="">Preferred Start Time *</option>
                      {(() => {
                        const opts = [];
                        for (let h = 11; h <= 20; h++) {
                          for (let m = 0; m < 60; m += 30) {
                            if (h === 20 && m > 0) break;
                            const period = h >= 12 ? 'PM' : 'AM';
                            const h12 = (h % 12) || 12;
                            const label = `${h12}:${String(m).padStart(2, '0')} ${period}`;
                            opts.push(<option key={label} value={label}>{label}</option>);
                          }
                        }
                        return opts;
                      })()}
                    </select>
                    <select
                      value={order.payment_method}
                      onChange={e => { setOrder({ ...order, payment_method: e.target.value }); setFieldErrors(f => ({ ...f, payment_method: false })); }}
                      className={`w-full p-4 rounded-xl border bg-white focus:outline-none focus:border-[#ea580c] text-[#1f140f] ${fieldErrors.payment_method ? 'border-red-400 bg-red-50' : 'border-[#fce7d2]'}`}
                    >
                      <option value="">How would you like to pay? *</option>
                      {PAYMENT_METHODS.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                    <textarea placeholder="Additional comments, extra add-on servings, or special requests?" rows={3} value={order.comments} onChange={e => setOrder({ ...order, comments: e.target.value })} className="w-full p-4 rounded-xl border border-[#fce7d2] focus:outline-none focus:border-[#ea580c] resize-none" />
                    <label className="flex items-center gap-3 cursor-pointer bg-orange-50 p-4 rounded-xl border border-[#fce7d2]">
                      <input type="checkbox" checked={order.mailingList} onChange={e => setOrder({ ...order, mailingList: e.target.checked })} className="w-5 h-5 accent-[#ea580c]" />
                      <span className="text-sm font-semibold text-[#1f140f]">Join our mailing list to receive exclusive catering specials and holiday deals!</span>
                    </label>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-[#574841] flex items-start gap-2.5">
                      <svg className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      <span>{depositDisclaimer}</span>
                    </div>
                    <div className="bg-[#fffaf5] border border-[#fce7d2] rounded-xl p-4 text-sm text-[#574841] flex items-start gap-2.5">
                      <svg className="w-4 h-4 text-[#ea580c] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6-13l6 3m0 13l5.447-2.724A1 1 0 0021 16.382V5.618a1 1 0 00-.553-.894L15 2m0 18V7m0 0L9 4"/></svg>
                      <span>{TRAVEL_FEE_DISCLAIMER}</span>
                    </div>
                    {Object.values(fieldErrors).some(Boolean) && (
                      <p className="text-sm text-red-600 font-semibold flex items-center gap-1.5">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>
                        Please fill in the required fields highlighted above.
                      </p>
                    )}
                    {submitError && (
                      <p className="text-sm text-red-600 font-semibold flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01"/></svg>
                        {submitError}
                      </p>
                    )}
                    <div className="mt-2 flex flex-col gap-3">
                      <button
                        onClick={handleSubmitQuote}
                        disabled={isSubmitting}
                        className="w-full bg-[#ea580c] text-white px-8 py-4 rounded-xl font-bold text-lg hover:bg-[#c2410c] shadow-lg transition disabled:opacity-70"
                      >
                        {isSubmitting ? 'Submitting…' : 'Submit Order Request'}
                      </button>
                      <div className="flex gap-3">
                        <button
                          onClick={handleDownloadPDF}
                          className="flex-1 flex items-center justify-center gap-2 border-2 border-[#fce7d2] text-[#574841] px-5 py-3 rounded-xl font-bold hover:bg-gray-50 transition text-sm"
                        >
                          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M16 12l-4 4-4-4M12 8v8"/></svg>
                          Download PDF
                        </button>
                        <button
                          onClick={resetForm}
                          className="flex-1 border-2 border-[#fce7d2] text-[#574841] px-5 py-3 rounded-xl font-bold hover:bg-gray-50 transition text-sm"
                        >
                          Start New Quote
                        </button>
                      </div>
                      <button onClick={() => setStep(3)} className="text-[#574841] font-bold hover:text-[#ea580c] text-sm self-start">
                        ← Back
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 5: Success ───────────────────────────────────────────── */}
            {step === 5 && (
              <div className="text-center py-10 animate-[fadeIn_0.5s_ease-in-out]">
                <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-12 h-12 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>
                </div>
                <h3 className="text-4xl font-bold text-[#1f140f] mb-4">Order Request Submitted</h3>
                <p className="text-xl text-[#574841] mb-2">Reference: <span className="font-bold text-[#ea580c]">{quoteId}</span></p>
                <p className="text-gray-600 max-w-md mx-auto mb-1">Check your email — we've sent your quote summary.</p>
                <p className="text-gray-500 max-w-md mx-auto">We'll follow up within 24 hours.</p>
                <p className="text-xs text-gray-400 mt-4 max-w-md mx-auto">All quotes are estimates and not final. You will receive your final quote by email within 24 hours.</p>
                <button onClick={resetForm} className="mt-8 bg-white border-2 border-[#fce7d2] text-[#1f140f] px-8 py-3 rounded-xl font-bold hover:bg-gray-50 transition shadow-sm">Start New Quote</button>
              </div>
            )}
          </div>
        </div>
        <style dangerouslySetInnerHTML={{ __html: `@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }` }} />
      </section>

      {/* ── Packages ──────────────────────────────────────────────────────── */}
      <section id="packages" className="py-20 max-w-6xl mx-auto px-6">
        <h2 className="text-4xl font-bold mb-12 text-[#1f140f] text-center">On-Site Packages</h2>
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <PackageCard title="Basic Service"    price={`$${packagePrices.Basic.toFixed(2)}`}    subtitle="Authentic street tacos, grilled fresh on la plancha." items={['3 Protein Choices','Corn Tortillas','Salsas & Fixings']} />
          <PackageCard title="Complete Service" price={`$${packagePrices.Complete.toFixed(2)}`} subtitle="Street tacos plus traditional sides." items={['Everything in Basic','Spanish Rice','Pinto Beans']} />
          <PackageCard title="Supreme Service"  price={`$${packagePrices.Supreme.toFixed(2)}`}  subtitle="Complete plus fresh quesadillas." items={['Everything in Complete','Fresh Quesadillas','Flour Tortillas']} featured />
        </div>

        <div className="grid md:grid-cols-2 gap-8 bg-[#fffaf5] p-8 md:p-12 rounded-2xl border border-[#fce7d2] shadow-sm">
          <div>
            <h4 className="text-xl font-bold text-[#ea580c] mb-4">Protein Options</h4>
            <p className="text-[#574841] mb-2 font-semibold">Basic (free for up to 3 selections):</p>
            <ul className="text-[#574841] mb-4">
              <li>• Chicken &nbsp;• Steak &nbsp;• Pork (Al Pastor)</li>
            </ul>
            <p className="text-[#574841] mb-2 font-semibold">Premium (per-guest surcharge):</p>
            <ul className="space-y-1 text-[#574841]">
              <li>• Birria <span className="font-bold text-[#1f140f]">(+$2.00)</span></li>
              <li>• Chicken Breast <span className="font-bold text-[#1f140f]">(+$1.00)</span></li>
              <li>• Shrimp <span className="font-bold text-[#1f140f]">(+$2.00)</span></li>
              <li>• Fish (Tilapia) <span className="font-bold text-[#1f140f]">(+$2.00)</span></li>
              <li>• Halal Chicken <span className="font-bold text-[#1f140f]">(+$2.00)</span></li>
              <li>• Halal Steak <span className="font-bold text-[#1f140f]">(+$2.00)</span></li>
              <li>• 4th Basic Protein <span className="font-bold text-[#1f140f]">(+$1.00)</span></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xl font-bold text-[#ea580c] mb-4">Serving Times & Staffing</h4>
            <div className="space-y-2 text-sm text-[#574841]">
              <p><span className="font-semibold text-[#1f140f]">30–49 guests:</span> 1 hr serve | 1 hr setup | 2 crew</p>
              <p><span className="font-semibold text-[#1f140f]">50–99 guests:</span> 2 hr serve | 1 hr setup | 2 crew</p>
              <p><span className="font-semibold text-[#1f140f]">100+ guests:</span> 2 hr serve | 1 hr setup | 2 crew</p>
              <p className="italic text-xs mt-3">
                • Serving hour surcharge (+$60 / +$90 if 100+). • Minimums: 50+ Sat | 30+ Sun & Weekdays. • Set-ups include taco cart, condiment table & canopy.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Reviews / social proof ────────────────────────────────────────────
           Placeholder for later: a photo gallery and customer testimonials
           section can be added in this same area. Not built yet — this is
           just the Yelp call-to-action for now. ──────────────────────────── */}
      <section className="py-16 bg-[#fffaf5] border-t border-[#fce7d2]">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-[#1f140f] mb-4">Hear From Our Customers</h2>
          <p className="text-[#574841] text-lg font-medium mb-8">See what people are saying about Fiesta Catering Co. on Yelp.</p>
          <a
            href="https://www.yelp.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#ea580c] text-white px-8 py-4 rounded-xl font-bold shadow-lg hover:bg-[#c2410c] transition text-lg"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 .587l3.668 7.568 8.332 1.151-6.064 5.828 1.48 8.279L12 19.771l-7.416 3.642 1.48-8.279L0 9.306l8.332-1.151z"/></svg>
            Read Our Reviews on Yelp
          </a>
        </div>
      </section>

      {/* ── Gallery — admin-managed photo carousel ────────────────────────── */}
      <section id="gallery" className="py-20 bg-white border-t border-[#fce7d2]">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4 text-[#1f140f]">Our Setup</h2>
            <p className="text-[#574841] text-lg font-medium">Fresh ingredients, grilled live.</p>
          </div>
          {galleryPhotos && galleryPhotos.length > 0 ? (
            <GalleryCarousel photos={galleryPhotos} />
          ) : (
            // Fallback so this section is never broken or empty — covers the brief moment
            // before the fetch resolves and the (should-never-happen) case of zero rows.
            <div className="grid md:grid-cols-2 gap-8">
              <div className="rounded-2xl overflow-hidden shadow-lg h-80">
                <img src="/images/gallery-1.jpg" alt="Fiesta Catering Co. buffet setup with staff" className="w-full h-full object-cover hover:scale-105 transition duration-500" />
              </div>
              <div className="rounded-2xl overflow-hidden shadow-lg h-80">
                <img src="/images/gallery-2.jpg" alt="Fiesta Catering Co. menu board and toppings" className="w-full h-full object-cover hover:scale-105 transition duration-500" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Contact ───────────────────────────────────────────────────────── */}
      <section id="contact" className="py-24 max-w-6xl mx-auto px-6 border-t border-[#fce7d2]">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4 text-[#1f140f]">Contact Us Now</h2>
          <p className="text-[#574841] text-lg font-medium">Ready to book or have a question? Reach out directly.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          <ContactCard icon={<svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.67A2 2 0 012 .18h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 14v2.92z"/></svg>} title="Phone" href="tel:5551234567" linkText="(555) 123-4567" sub="Call or Text (8 AM – 8 PM PST)" />
          <ContactCard icon={<svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,7 12,13 22,7"/></svg>} title="Email" href="mailto:hello@fiestacatering.example" linkText="hello@fiestacatering.example" sub="Send us your detailed inquiry" />
          <ContactCard icon={<svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>} title="Location" text="Orange County, CA" sub="We bring the taquería to you." />
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer className="bg-[#ea580c] text-white py-16">
        <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-4 gap-10 text-sm">
          <div>
            <img src="/images/logo.png" alt="Fiesta Catering Co." className="h-28 mb-4 object-contain" onError={e => { e.target.style.display = 'none' }} />
            <p className="text-white/80">Authentic street tacos, grilled live at your venue.</p>
          </div>
          <div>
            <h5 className="text-white font-bold text-lg mb-4">Visit</h5>
            <p className="text-white/80 text-base">Anaheim, CA 92805<br />Serving Orange County</p>
          </div>
          <div>
            <h5 className="text-white font-bold text-lg mb-4">Hours</h5>
            <p className="font-bold text-white text-base">Available 7 days a week</p>
            <p className="text-white/80 text-base">By appointment</p>
          </div>
          <div>
            <h5 className="text-white font-bold text-lg mb-4">Connect</h5>
            <div className="flex gap-4 items-center">
              <SocialLink href="https://www.facebook.com"              icon={<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.469h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.469h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>} />
              <SocialLink href="https://www.instagram.com"             icon={<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>} />
              <SocialLink href="https://www.yelp.com" icon={<path d="M12.195 19.344c-1.378.18-2.585-.68-2.695-1.921l-.316-3.553 3.633.315 3.528.307c1.23.107 2.072 1.326 1.879 2.705-.192 1.376-1.558 2.053-2.924 1.956l-3.105-.269.006.457v.003zm-1.045-8.232l-3.328 1.258-3.003 1.135c-1.155.437-1.42 2.001-.591 3.479.828 1.478 2.217 2.193 3.235 1.583l2.844-1.706-1.23-3.256 2.073-2.493zm-1.579-1.396l-3.414-1.01-2.92-.864c-1.19-.351-2.29.625-2.449 2.172-.158 1.545.696 2.736 1.83 2.946l2.923.541 2.502 2.216.528-6.001zm3.83-7.234c-2.41-.663-4.568.966-4.996 3.754-.427 2.791.737 4.908 3.12 5.56l4.636 1.267.458-3.245-3.218-7.336zM15.42 12.35l3.208-1.547 3.284-1.583c1.109-.535 1.761-1.927 1.455-3.097-.306-1.169-1.731-1.742-2.905-1.268l-3.003 1.213-.646 3.435-1.393 2.847z"/>} />
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 mt-12 pt-8 border-t border-white/20 text-center text-white/70">
          © 2026 Fiesta Catering Co.. All rights reserved. · <a href="https://fiestacatering.example" className="hover:text-white transition">fiestacatering.example</a>
        </div>
      </footer>

      {/* ── Back to top ──────────────────────────────────────────────────── */}
      <button
        onClick={scrollToTop}
        aria-label="Back to top"
        className={`fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-[#ea580c] text-white shadow-lg flex items-center justify-center hover:bg-[#c2410c] transition-opacity duration-300 ${showScrollTop ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="19" x2="12" y2="5" />
          <polyline points="5 12 12 5 19 12" />
        </svg>
      </button>
    </main>
  );
}

// ── Instagram-style homepage gallery carousel ─────────────────────────────────
// Swipeable on mobile (touch), arrow buttons on desktop, dot indicators. Manages its own
// slide index internally so the parent only ever has to pass the photo list.
function GalleryCarousel({ photos }) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef(null);

  if (!photos.length) return null;
  const goTo = (i) => setIndex((i + photos.length) % photos.length);
  const photo = photos[index];

  const onTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(deltaX) > 50) goTo(index + (deltaX < 0 ? 1 : -1));
    touchStartX.current = null;
  };

  return (
    <div>
      <div
        className="relative rounded-2xl overflow-hidden shadow-lg h-80 sm:h-[28rem] bg-gray-100"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <img
          key={photo.id}
          src={photo.image_url}
          alt={photo.caption || 'Fiesta Catering Co.'}
          className="w-full h-full object-cover"
        />
        {photo.caption && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4 sm:p-6">
            <p className="text-white font-semibold text-sm sm:text-base">{photo.caption}</p>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <button
              onClick={() => goTo(index - 1)}
              aria-label="Previous photo"
              className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 bg-white/85 hover:bg-white text-[#1f140f] rounded-full w-10 h-10 shadow-md transition"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <button
              onClick={() => goTo(index + 1)}
              aria-label="Next photo"
              className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 bg-white/85 hover:bg-white text-[#1f140f] rounded-full w-10 h-10 shadow-md transition"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          {photos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => goTo(i)}
              aria-label={`Go to photo ${i + 1}`}
              className={`w-2.5 h-2.5 rounded-full transition ${i === index ? 'bg-[#ea580c]' : 'bg-[#fce7d2]'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────
function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="font-bold">{label}:</span><span>{value}</span>
    </div>
  );
}

function PackageCard({ title, price, subtitle, items, featured = false }) {
  return (
    <div className={`bg-white p-10 rounded-2xl shadow-md border hover:-translate-y-1 hover:shadow-lg transition relative ${featured ? 'border-2 border-[#ea580c] scale-105' : 'border-[#fce7d2]'}`}>
      {featured && <div className="absolute -top-4 right-6 bg-[#ea580c] text-white px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wide">Most Popular</div>}
      <h3 className="text-3xl font-bold mb-1 text-[#ea580c]">{title}</h3>
      <div className="font-bold text-lg mb-6 text-[#1f140f]">{price} per guest + tax</div>
      <p className="text-[#574841] mb-6 italic">{subtitle}</p>
      <ul className="space-y-3 text-[#574841]">
        {items.map(i => <li key={i} className="flex gap-2"><span className="text-[#ea580c] font-bold">✓</span>{i}</li>)}
      </ul>
    </div>
  );
}

function ContactCard({ icon, title, href, linkText, text, sub }) {
  return (
    <div className="bg-[#fffaf5] p-10 rounded-2xl shadow-sm border border-[#fce7d2] text-center flex flex-col items-center hover:shadow-md transition">
      <div className="w-16 h-16 bg-[#ea580c]/10 rounded-full flex items-center justify-center mb-6 text-[#ea580c]">{icon}</div>
      <h3 className="text-2xl font-bold text-[#1f140f] mb-2">{title}</h3>
      {href
        ? <a href={href} className="text-xl font-bold text-[#ea580c] hover:underline break-all">{linkText}</a>
        : <p className="text-xl font-bold text-[#ea580c]">{text}</p>
      }
      <p className="text-[#574841] mt-2 text-sm">{sub}</p>
    </div>
  );
}

function SocialLink({ href, icon }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="bg-white/10 p-2.5 rounded-full hover:bg-white/20 transition">
      <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">{icon}</svg>
    </a>
  );
}

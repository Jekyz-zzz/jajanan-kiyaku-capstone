import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Receipt,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  User,
  Phone,
  Tag,
  CreditCard,
  QrCode,
  Banknote,
  Send,
  Printer,
  AlertCircle,
  Store,
  Globe,
  Calendar,
  Search,
  ClipboardPaste,
  TriangleAlert,
  Loader2,
} from 'lucide-react';
import { OUTLETS } from '../../data/mockData';
import { useOutletStore } from '../../hooks/useOutletStore';
import { useAuthStore } from '../../hooks/useAuthStore';
import { ProductItem } from '../../data/productHppData';
import { productStore } from '../../data/productStore';
import { useProductStore } from '../../hooks/useProductStore';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import {
  cashSessionsApi,
  pesananApi,
  referencesApi,
  transactionsApi,
} from '../../services/api';
import { CustomDropdown } from '../common/CustomDropdown';
import { useToast } from '../../contexts/ToastContext';
import {
  ChannelType,
  ChannelCategory,
  PaymentMethod,
  PaymentAccountType,
  TransactionItem,
  TransactionToppingItem,
  TransactionRecord,
  TransactionStatus,
  ShippingInfo
} from '../../data/transactionStore';
import {
  buildSeblakWithToppingsCartRows,
  formatProductDisplayName,
  getSellableToppingsForPos,
  getValidToppingsForMenu,
  isProductSellableInPos,
  isToppingBasedZeroPriceMenu,
  matchesProductSearch,
  resolvePosUnitPrice,
  validateSeblakCartState,
} from '../../utils/priceCalculator';
import {
  buildCompleteSalePayload,
  calculateTransactionSummary,
  validateDiscountAndExtraFee,
  validateAndComputeQrisPayment,
} from '../../utils/transactionCalculations';
import {
  AI_UNAVAILABLE_MESSAGE,
  drafToCartItems,
  linkParseLogSafely,
  resolveModalOutletContext,
  validateOrderCartForSubmit,
} from '../../utils/orderDraft';

const MAX_PASTE_LENGTH = 1000;

export interface NewTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (orderData: TransactionRecord) => void;
  initialDraft?: TransactionRecord | null;
}

const ONLINE_ORIGINS = [
  'WhatsApp',
  'Instagram',
  'GoFood',
  'GrabFood',
  'ShopeeFood',
  'Website/Katalog',
  'Lainnya',
];

const formatDateTimeLocal = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  const validDate = Number.isNaN(d.getTime()) ? new Date() : d;
  validDate.setMinutes(validDate.getMinutes() - validDate.getTimezoneOffset());
  return validDate.toISOString().slice(0, 16);
};

export const NewTransactionModal: React.FC<NewTransactionModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialDraft,
}) => {
  const { normalizePhoneNumber } = useTransactionStore();
  const { outlets: storeOutlets } = useOutletStore();
  const { user, isAdminPusat } = useAuthStore();
  const { showToast } = useToast();

  const { products } = useProductStore();

  // 1. Order Info State
  const [channelCategory, setChannelCategory] = useState<ChannelCategory>(
    initialDraft?.channelCategory ||
      (initialDraft?.channel === 'GoFood' ||
      initialDraft?.channel === 'GrabFood' ||
      initialDraft?.channel === 'ShopeeFood'
        ? 'Online Store'
        : 'Offline Store')
  );

  // Active & priced (> Rp0) or topping-based Rp0 MENU products filterable for sale from Produk & HPP
  const availableProducts = useMemo(() => {
    return products.filter((p) => isProductSellableInPos(p, channelCategory, products));
  }, [products, channelCategory]);

  const hiddenUnpricedCount = useMemo(() => {
    return products.filter(
      (p) => p.status !== 'Pre-Order' && !isProductSellableInPos(p, channelCategory, products)
    ).length;
  }, [products, channelCategory]);
  const [onlineOrigin, setOnlineOrigin] = useState<string>(
    initialDraft?.orderSource || 'WhatsApp'
  );
  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [extraFeeInput, setExtraFeeInput] = useState<string>('');

  const [txDate, setTxDate] = useState<string>(() => formatDateTimeLocal());

  const { activeOutlets, activeOutletId, activeOutletName } = useOutletStore();
  const [selectedOutlet, setSelectedOutlet] = useState<string>(() =>
    resolveModalOutletContext({
      initialDraftOutlet: initialDraft?.outlet,
      activeOutletId,
      activeOutletName,
      activeOutlets,
      userOutlets: user?.outlets,
      isAdminPusat,
    })
  );

  useEffect(() => {
    if (isOpen) {
      if (products.length === 0) {
        void productStore.syncFromBackend(isAdminPusat).catch(() => {});
      }
      setSelectedOutlet(
        resolveModalOutletContext({
          initialDraftOutlet: initialDraft?.outlet,
          activeOutletId,
          activeOutletName,
          activeOutlets,
          userOutlets: user?.outlets,
          isAdminPusat,
        })
      );
    }
  }, [
    isOpen,
    initialDraft,
    activeOutletId,
    activeOutletName,
    activeOutlets,
    user?.outlets,
    isAdminPusat,
    products.length,
  ]);
  const [orderStatus, setOrderStatus] = useState<TransactionStatus>('selesai');

  // 2. Customer State
  const [customerName, setCustomerName] = useState<string>(initialDraft?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState<string>(initialDraft?.customerPhone || '');
  const [generalNotes, setGeneralNotes] = useState<string>(initialDraft?.generalNotes || '');

  // 3. Product Catalog & Search State
  const [productSearch, setProductSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');

  // 4. Cart Items State
  const [cartItems, setCartItems] = useState<TransactionItem[]>(initialDraft?.items || []);

  // Topping Picker Modal State
  const [activeToppingProduct, setActiveToppingProduct] = useState<ProductItem | null>(null);
  const [tempToppingPicks, setTempToppingPicks] = useState<{ [toppingId: string]: number }>({});
  // Catalog-topping Picker State for Rp0 MENU (e.g. M01 Seblak)
  const [activeCatalogToppingMenu, setActiveCatalogToppingMenu] = useState<ProductItem | null>(null);
  const [catalogToppingPicks, setCatalogToppingPicks] = useState<{ [toppingId: string]: number }>({});
  const [catalogParentQty, setCatalogParentQty] = useState<number>(1);

  // 5. Discount State
  const [discountType, setDiscountType] = useState<'nominal' | 'percent'>(
    initialDraft?.discountType || 'nominal'
  );
  const [discountValueInput, setDiscountValueInput] = useState<string>(
    initialDraft ? String(initialDraft.discountValue || '') : ''
  );
  const [discountReason, setDiscountReason] = useState<string>(
    initialDraft?.discountReason || ''
  );

  // 6. Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [qrisAdminFeeInput, setQrisAdminFeeInput] = useState<string>('');
  const [bankName, setBankName] = useState<string>('BCA');
  const [bankRefInput, setBankRefInput] = useState<string>('');

  // UI Flow State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submitLockRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const [completedTx, setCompletedTx] = useState<TransactionRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 7. Paste WhatsApp order (AI order reader) State
  const [showPaste, setShowPaste] = useState<boolean>(false);
  const [pasteText, setPasteText] = useState<string>('');
  const [isReadingOrder, setIsReadingOrder] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInfo, setAiInfo] = useState<{ unknown: string[]; generalNote: string | null } | null>(
    null
  );
  const [parseLogId, setParseLogId] = useState<string | null>(null);

  const resetPasteState = () => {
    setShowPaste(false);
    setPasteText('');
    setIsReadingOrder(false);
    setAiError(null);
    setAiInfo(null);
    setParseLogId(null);
  };

  const handleChannelCategoryChange = (nextCategory: ChannelCategory) => {
    setChannelCategory(nextCategory);
    setErrorMsg(null);
    if (nextCategory === channelCategory) return;

    // Keep cart item prices consistent with active Offline/Online channel pricing
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.productKind !== 'fixed') return item;
        const sourceProduct = products.find((p) => p.id === item.productId);
        if (!sourceProduct) return item;
        const nextUnitPrice = resolvePosUnitPrice(sourceProduct, nextCategory);
        if (nextUnitPrice <= 0 || nextUnitPrice === item.unitPrice) return item;
        return {
          ...item,
          unitPrice: nextUnitPrice,
          subtotalPrice: nextUnitPrice * item.quantity,
        };
      })
    );
  };

  // Sync full draft or reset form whenever modal opens or initialDraft changes
  useEffect(() => {
    if (!isOpen) return;

    setCompletedTx(null);
    setErrorMsg(null);
    resetPasteState();
    submitLockRef.current = false;

    if (initialDraft) {
      const isOnline =
        initialDraft.channelCategory === 'Online Store' ||
        ['GoFood', 'GrabFood', 'ShopeeFood', 'WhatsApp', 'Instagram'].includes(initialDraft.channel);
      const draftExtraFee = initialDraft.extraFee ?? initialDraft.shippingInfo?.extraFee;

      setChannelCategory(isOnline ? 'Online Store' : 'Offline Store');
      setOnlineOrigin(initialDraft.orderSource || 'WhatsApp');
      setDeliveryMethod(initialDraft.shippingInfo?.deliveryMethod || 'pickup');
      setDeliveryAddress(initialDraft.shippingInfo?.address || '');
      setExtraFeeInput(draftExtraFee && draftExtraFee > 0 ? String(draftExtraFee) : '');
      setTxDate(formatDateTimeLocal(initialDraft.createdAt));
      setOrderStatus(initialDraft.status === 'draft' ? 'selesai' : initialDraft.status);
      setCartItems(
        (initialDraft.items || []).map((item) => ({
          ...item,
          toppings: item.toppings ? item.toppings.map((t) => ({ ...t })) : undefined,
        }))
      );
      setCustomerName(initialDraft.customerName || '');
      setCustomerPhone(initialDraft.customerPhone || '');
      setGeneralNotes(initialDraft.generalNotes || '');
      setDiscountType(initialDraft.discountType || 'nominal');
      setDiscountValueInput(initialDraft.discountValue ? String(initialDraft.discountValue) : '');
      setDiscountReason(initialDraft.discountReason || '');
      setPaymentMethod(initialDraft.payment?.method || 'tunai');
      setCashReceivedInput(
        initialDraft.payment?.cashReceived !== undefined
          ? String(initialDraft.payment.cashReceived)
          : ''
      );
      setQrisAdminFeeInput(
        initialDraft.payment?.method === 'qris' && initialDraft.payment?.qrisAdminFee !== undefined
          ? String(initialDraft.payment.qrisAdminFee)
          : ''
      );
      setBankName(initialDraft.payment?.bankName || 'BCA');
      setBankRefInput(initialDraft.payment?.bankRef || '');
    } else {
      setChannelCategory('Offline Store');
      setOnlineOrigin('WhatsApp');
      setDeliveryMethod('pickup');
      setDeliveryAddress('');
      setExtraFeeInput('');
      setTxDate(formatDateTimeLocal());
      setOrderStatus('selesai');
      setCartItems([]);
      setCustomerName('');
      setCustomerPhone('');
      setGeneralNotes('');
      setDiscountType('nominal');
      setDiscountValueInput('');
      setDiscountReason('');
      setPaymentMethod('tunai');
      setCashReceivedInput('');
      setQrisAdminFeeInput('');
      setBankName('BCA');
      setBankRefInput('');
    }
  }, [isOpen, initialDraft]);

  // Derived Financial Calculations (single source of truth)
  const rawSubtotal = useMemo(() => {
    return cartItems.reduce((sum, it) => sum + it.subtotalPrice, 0);
  }, [cartItems]);

  const isWhatsAppOnline = channelCategory === 'Online Store' && onlineOrigin === 'WhatsApp';

  const pricingValidation = useMemo(() => {
    return validateDiscountAndExtraFee({
      subtotal: rawSubtotal,
      discountType,
      discountRawValue: discountValueInput,
      isOnlineChannel: isWhatsAppOnline,
      extraFeeRawValue: extraFeeInput,
    });
  }, [rawSubtotal, discountType, discountValueInput, isWhatsAppOnline, extraFeeInput]);

  const { subtotal, totalHpp, discountAmount, extraFee, totalAmount } = useMemo(() => {
    return calculateTransactionSummary({
      items: cartItems,
      discountType,
      discountValue: pricingValidation.discountValue,
      extraFee: isWhatsAppOnline ? pricingValidation.extraFee : 0,
    });
  }, [
    cartItems,
    discountType,
    pricingValidation.discountValue,
    pricingValidation.extraFee,
    isWhatsAppOnline,
  ]);

  // Cash change calculation
  const cashReceivedNum = parseFloat(cashReceivedInput) || 0;
  const cashChange = Math.max(0, cashReceivedNum - totalAmount);
  const qrisCalc = useMemo(
    () => validateAndComputeQrisPayment(totalAmount, qrisAdminFeeInput),
    [totalAmount, qrisAdminFeeInput]
  );
  const orderCartValidation = useMemo(
    () => validateOrderCartForSubmit(cartItems, products, channelCategory),
    [cartItems, products, channelCategory]
  );

  // Categories list
  const categories = ['Semua', 'Makanan', 'Camilan', 'Minuman', 'Dessert'];

  // Filtered Products for Catalog
  const filteredProducts = useMemo(() => {
    return availableProducts.filter((p) => {
      if (selectedCategory !== 'Semua' && p.category !== selectedCategory) return false;
      return matchesProductSearch(p, productSearch);
    });
  }, [availableProducts, selectedCategory, productSearch]);

  // Add Product to Cart
  const handleAddProduct = (product: ProductItem) => {
    setErrorMsg(null);

    if (!isProductSellableInPos(product, channelCategory, products)) {
      setErrorMsg(
        'Produk dengan harga Rp0 belum dapat dipilih di POS. Lengkapi harga pada menu Produk & HPP.'
      );
      return;
    }

    if (isToppingBasedZeroPriceMenu(product, products, channelCategory)) {
      setActiveCatalogToppingMenu(product);
      setCatalogToppingPicks({});
      setCatalogParentQty(1);
      return;
    }

    if (product.productKind === 'topping') {
      setActiveToppingProduct(product);
      setTempToppingPicks({});
      return;
    }

    const unitPrice = resolvePosUnitPrice(product, channelCategory);
    if (unitPrice <= 0) {
      setErrorMsg('Harga jual produk harus lebih dari Rp0.');
      return;
    }
    const unitHpp = product.hpp;

    const existingIdx = cartItems.findIndex(
      (it) => it.productId === product.id && it.productKind === 'fixed'
    );

    if (existingIdx >= 0) {
      setCartItems((prev) => {
        const copy = [...prev];
        const item = copy[existingIdx];
        const nextQty = item.quantity + 1;
        copy[existingIdx] = {
          ...item,
          quantity: nextQty,
          subtotalPrice: item.unitPrice * nextQty,
          subtotalHpp: item.unitHpp * nextQty,
        };
        return copy;
      });
    } else {
      const newItem: TransactionItem = {
        productId: product.id,
        productName: product.name,
        category: product.category,
        productKind: 'fixed',
        salesUnit: product.salesUnit || 'porsi',
        quantity: 1,
        unitPrice,
        unitHpp,
        subtotalPrice: unitPrice,
        subtotalHpp: unitHpp,
      };
      setCartItems((prev) => [...prev, newItem]);
    }
  };

  // Add Topping Product
  const handleConfirmToppings = () => {
    if (!activeToppingProduct) return;

    const availableToppings = getSellableToppingsForPos(activeToppingProduct.toppings);
    const chosenToppings: TransactionToppingItem[] = [];

    availableToppings.forEach((top) => {
      const qty = tempToppingPicks[top.id] || 0;
      if (qty > 0) {
        chosenToppings.push({
          id: top.id,
          name: top.name,
          unit: top.unit,
          quantity: qty,
          sellingPrice: top.sellingPrice,
          hpp: top.hpp,
          subtotalPrice: top.sellingPrice * qty,
          subtotalHpp: top.hpp * qty,
        });
      }
    });

    if (chosenToppings.length === 0) {
      setErrorMsg('Pilih minimal 1 topping.');
      return;
    }

    const toppingsTotalPrice = chosenToppings.reduce((s, t) => s + t.subtotalPrice, 0);
    const toppingsTotalHpp = chosenToppings.reduce((s, t) => s + t.subtotalHpp, 0);
    const unitHpp = activeToppingProduct.hpp + toppingsTotalHpp;

    const newItem: TransactionItem = {
      productId: activeToppingProduct.id,
      productName: activeToppingProduct.name,
      category: activeToppingProduct.category,
      productKind: 'topping',
      salesUnit: activeToppingProduct.salesUnit || 'mangkuk',
      quantity: 1,
      unitPrice: toppingsTotalPrice,
      unitHpp,
      subtotalPrice: toppingsTotalPrice,
      subtotalHpp: unitHpp,
      toppings: chosenToppings,
    };

    setCartItems((prev) => [...prev, newItem]);
    setActiveToppingProduct(null);
    setTempToppingPicks({});
  };

  const handleConfirmCatalogToppings = () => {
    if (!activeCatalogToppingMenu) return;
    const selections = Object.entries(catalogToppingPicks).map(([toppingId, quantity]) => ({
      toppingId,
      quantity,
    }));
    const built = buildSeblakWithToppingsCartRows({
      parentProduct: activeCatalogToppingMenu,
      parentQuantity: catalogParentQty,
      toppingSelections: selections,
      allProducts: products,
      channelCategory,
    });
    if (!built.ok) {
      setErrorMsg(built.error);
      return;
    }
    setCartItems((prev) => [...prev, ...(built.rows as TransactionItem[])]);
    setActiveCatalogToppingMenu(null);
    setCatalogToppingPicks({});
    setCatalogParentQty(1);
  };

  const handleUpdateItemQty = (index: number, delta: number) => {
    setCartItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      const nextQty = item.quantity + delta;
      if (nextQty <= 0) {
        copy.splice(index, 1);
        return copy;
      }
      copy[index] = {
        ...item,
        quantity: nextQty,
        subtotalPrice: item.unitPrice * nextQty,
        subtotalHpp: item.unitHpp * nextQty,
      };
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    setCartItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Read pasted WhatsApp chat via AI; failure never blocks manual input
  const handleReadOrder = async () => {
    const text = pasteText.trim();
    if (!text || isReadingOrder) return;
    setAiError(null);
    setErrorMsg(null);

    const matchedOutlet = storeOutlets.find(
      (o) => o.id === selectedOutlet || o.name.toLowerCase() === selectedOutlet.toLowerCase()
    );
    if (!matchedOutlet?.id || selectedOutlet === 'all' || selectedOutlet === 'Semua Outlet') {
      setAiError('Pilih outlet fisik transaksi terlebih dahulu sebelum membaca pesanan WA.');
      return;
    }

    setIsReadingOrder(true);
    try {
      let currentProducts = products;
      if (currentProducts.length === 0) {
        await productStore.syncFromBackend(isAdminPusat).catch(() => {});
        currentProducts = productStore.getProducts();
      }
      const { logId, draf } = await pesananApi.baca(text, matchedOutlet.id);
      const rows = drafToCartItems(draf, currentProducts, channelCategory);
      setCartItems((prev) => [...prev, ...rows]);
      setParseLogId(String(logId));
      setAiInfo({
        unknown: (draf.tidak_dikenali ?? []).map((u) =>
          typeof u === 'string' ? u : String(u?.teks ?? JSON.stringify(u))
        ),
        generalNote: draf.catatan_umum ?? null,
      });
      setPasteText('');
      setShowPaste(false);
      if (rows.length === 0) setAiError('Tidak ada item yang terbaca dari chat. Silakan input manual.');
    } catch {
      setAiError(AI_UNAVAILABLE_MESSAGE);
    } finally {
      setIsReadingOrder(false);
    }
  };

  // Let the cashier pair a not-matched AI row with a real product
  const handleAssignProduct = (index: number, productId: string) => {
    const product = availableProducts.find((p) => p.id === productId);
    if (!product || product.productKind === 'topping') return;
    if (isToppingBasedZeroPriceMenu(product, products, channelCategory)) return;
    const unitPrice = resolvePosUnitPrice(product, channelCategory);
    setCartItems((prev) =>
      prev.map((item, i) =>
        i !== index
          ? item
          : {
              ...item,
              productId: product.id,
              productName: product.name,
              category: product.category,
              productKind: 'fixed',
              salesUnit: product.salesUnit || 'porsi',
              unitPrice,
              unitHpp: product.hpp,
              subtotalPrice: unitPrice * item.quantity,
              subtotalHpp: product.hpp * item.quantity,
              itemNotes: product.variant
                ? [item.itemNotes, `Varian: ${product.variant}`].filter(Boolean).join('; ')
                : item.itemNotes,
              aiReview: undefined,
            }
      )
    );
  };

  // Reset and Close
  const handleModalClose = () => {
    setCartItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setGeneralNotes('');
    setDeliveryAddress('');
    setExtraFeeInput('');
    setDiscountValueInput('');
    setDiscountReason('');
    setCashReceivedInput('');
    setCompletedTx(null);
    setErrorMsg(null);
    resetPasteState();
    submitLockRef.current = false;
    onClose();
  };

  // Common Submission Logic
  const executeSave = async (mode: 'draft' | 'transaksi' | 'transaksi_cetak') => {
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg(null);

    const cartCheck = validateOrderCartForSubmit(cartItems, products, channelCategory);
    if (!cartCheck.isValid) {
      const msg = cartCheck.error || 'Periksa kembali item pesanan sebelum menyimpan.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (!pricingValidation.isValid) {
      const msg =
        pricingValidation.discountError ||
        pricingValidation.extraFeeError ||
        'Periksa kembali nominal diskon atau biaya tambahan.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (
      !selectedOutlet ||
      selectedOutlet === 'all' ||
      selectedOutlet === 'Semua Outlet' ||
      selectedOutlet.trim() === ''
    ) {
      const msg =
        'Pilih outlet fisik transaksi terlebih dahulu. "Semua Outlet" hanya untuk ringkasan tampilan.';
      setErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    const isDraftMode = mode === 'draft';
    const statusToSave: TransactionStatus = isDraftMode
      ? 'draft'
      : channelCategory === 'Offline Store'
      ? 'selesai'
      : orderStatus;

    // Payment validation only required when completing a transaction with totalAmount > Rp0
    let paymentDetails = undefined;
    if (statusToSave === 'selesai' && totalAmount > 0) {
      let account: PaymentAccountType = 'kas_tunai';
      if (paymentMethod === 'tunai') {
        account = 'kas_tunai';
        if (cashReceivedNum < totalAmount) {
          setErrorMsg(
            `Uang tunai kurang dari total tagihan (Rp ${totalAmount.toLocaleString('id-ID')}).`
          );
          return;
        }
      } else if (paymentMethod === 'qris') {
        account = 'saldo_qris';
        if (!qrisCalc.isValid) {
          const msg = qrisCalc.error || 'Biaya admin QRIS tidak valid.';
          setErrorMsg(msg);
          showToast(msg, 'error');
          return;
        }
      } else if (paymentMethod === 'transfer') {
        account = 'rekening_bank';
      }

      paymentDetails = {
        method: paymentMethod,
        account,
        cashReceived: paymentMethod === 'tunai' ? cashReceivedNum : undefined,
        cashChange: paymentMethod === 'tunai' ? cashChange : undefined,
        qrisGross: paymentMethod === 'qris' ? qrisCalc.qrisGross : undefined,
        qrisAdminFee: paymentMethod === 'qris' ? qrisCalc.qrisAdminFee : undefined,
        qrisNet: paymentMethod === 'qris' ? qrisCalc.qrisNet : undefined,
        bankName: paymentMethod === 'transfer' ? bankName : undefined,
        bankRef: paymentMethod === 'transfer' ? bankRefInput || 'TRF-POS' : undefined,
        confirmedAt: new Date().toISOString(),
        confirmedBy: 'Kasir Utama',
      };
    }

    const shippingInfo: ShippingInfo | undefined =
      channelCategory === 'Online Store'
        ? {
            deliveryMethod,
            address: deliveryAddress.trim() || undefined,
            extraFee: extraFee > 0 ? extraFee : undefined,
          }
        : undefined;

    const channelVal: ChannelType = channelCategory;
    const orderSourceVal = channelCategory === 'Online Store' ? onlineOrigin : 'Kasir Toko';

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const matchedOutlet = storeOutlets.find(
        (o) => o.id === selectedOutlet || o.name.toLowerCase() === selectedOutlet.toLowerCase()
      );
      const outletId = matchedOutlet?.id || user?.outlets?.[0]?.id || '1';

      const openSession = await cashSessionsApi.current(outletId);
      if (!openSession?.id) {
        const msg = 'Sesi kas belum dibuka untuk outlet ini. Silakan buka sesi kas terlebih dahulu.';
        setErrorMsg(msg);
        showToast(msg, 'error');
        return;
      }

      const [channels, paymentMethods] = await Promise.all([
        referencesApi.salesChannels(),
        referencesApi.paymentMethods(),
      ]);

      const sourceLower = (channelCategory === 'Online Store' ? onlineOrigin : 'OFFLINE').toLowerCase();
      const matchedChannel =
        channels.find((c) => sourceLower.includes(c.code.toLowerCase())) ||
        channels.find((c) => c.code === 'OFFLINE') ||
        channels[0];

      const pmTargetCode =
        paymentMethod === 'qris' ? 'QRIS' : paymentMethod === 'transfer' ? 'TRANSFER' : 'CASH';
      const matchedPm =
        paymentMethods.find((p) => p.code.toUpperCase() === pmTargetCode) || paymentMethods[0];

      const accountId =
        paymentMethod === 'transfer' ? '2' : paymentMethod === 'qris' ? '3' : '1';

      const isWhatsapp = matchedChannel?.code === 'WHATSAPP';
      const itemsPayload = cartItems.map((item) => ({
        productId: String(item.productId),
        quantity: item.quantity,
        customComponentIds: [],
      }));

      let savedTx: any;
      if (initialDraft && initialDraft.status === 'draft' && /^\d+$/.test(initialDraft.id)) {
        savedTx = await transactionsApi.updateSale(initialDraft.id, {
          salesChannelId: matchedChannel.id,
          items: itemsPayload,
          shippingFee: isWhatsapp ? extraFee.toFixed(2) : '0.00',
          shippingSubsidy: '0.00',
          notes: generalNotes || undefined,
        });
      } else {
        savedTx = await transactionsApi.createSale({
          outletId,
          cashSessionId: String(openSession.id),
          salesChannelId: matchedChannel.id,
          items: itemsPayload,
          shippingFee: isWhatsapp ? extraFee.toFixed(2) : '0.00',
          shippingSubsidy: '0.00',
          notes: generalNotes || undefined,
        });
      }

      if (statusToSave !== 'draft') {
        savedTx = await transactionsApi.completeSale(
          String(savedTx.id),
          buildCompleteSalePayload({
            paymentMethod,
            paymentMethodId: matchedPm.id,
            accountId,
            qrisCalc,
            notes: generalNotes || undefined,
          })
        );
      }

      const { transactionStore } = await import('../../data/transactionStore');
      await transactionStore.syncFromBackend(isAdminPusat);

      const createdIso = savedTx.transactionDate || savedTx.createdAt || new Date().toISOString();
      const finalRecord: TransactionRecord = {
        id: String(savedTx.id),
        code: savedTx.transactionNumber,
        createdAt: createdIso,
        updatedAt: savedTx.updatedAt || createdIso,
        channel: channelVal,
        channelCategory,
        orderSource: orderSourceVal,
        shippingInfo,
        extraFee: Number(savedTx.shippingFeeExact ?? extraFee),
        outlet: matchedOutlet?.name || selectedOutlet,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        items: cartItems,
        itemsSummary: cartItems.map((i) => `${i.quantity}x ${i.productName}`).join(', '),
        generalNotes: generalNotes || undefined,
        discountType,
        discountValue: pricingValidation.discountValue,
        discountReason: discountReason || undefined,
        discountAmount: 0,
        subtotal: Number(savedTx.grossAmountExact ?? 0) - Number(savedTx.shippingFeeExact ?? 0),
        totalAmount: Number(savedTx.grossAmountExact ?? 0),
        totalHpp: 0,
        grossProfit: Number(savedTx.netAmountExact ?? 0),
        grossMarginPct: 0,
        status: savedTx.status === 'COMPLETED' ? 'selesai' : 'draft',
        payment: paymentDetails,
        actor: user?.name || 'Kasir',
      };

      // Link the AI parse log to the saved nota; a failure or timeout must never fail the saved nota
      if (parseLogId) {
        const logIdToPatch = parseLogId;
        setParseLogId(null);
        const linkResult = await linkParseLogSafely({
          logId: logIdToPatch,
          notaId: String(savedTx.id),
          items: cartItems,
          total: totalAmount,
          linkFn: pesananApi.simpanHasil,
        });
        if (!linkResult.linked && linkResult.warning) {
          showToast(linkResult.warning, 'info');
        }
      }

      if (!isMountedRef.current) return;
      setCompletedTx(finalRecord);
      if (onSuccess) onSuccess(finalRecord);

      if (mode === 'transaksi_cetak') {
        setTimeout(() => {
          window.print();
        }, 300);
      }
    } catch (err: any) {
      const msg = err?.message || 'Gagal menyimpan transaksi ke server.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  // WhatsApp receipt generator
  const getWhatsAppReceiptUrl = (tx: TransactionRecord) => {
    if (!tx.customerPhone) return '#';
    const normalized = normalizePhoneNumber(tx.customerPhone);
    const dateStr = new Date(tx.createdAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    let msg = `*NOTA PENJUALAN JAJANAN KIYAKU*\n`;
    msg += `No. Transaksi : ${tx.code}\n`;
    msg += `Waktu          : ${dateStr} WIB\n`;
    msg += `Outlet         : ${tx.outlet}\n`;
    msg += `Kanal          : ${tx.channelCategory || tx.channel}${tx.orderSource ? ` (${tx.orderSource})` : ''}\n`;
    if (tx.customerName) msg += `Pelanggan      : ${tx.customerName}\n`;
    msg += `--------------------------------\n`;

    tx.items.forEach((it, idx) => {
      msg += `${idx + 1}. ${it.productName} (${it.quantity}x)\n`;
      if (it.toppings && it.toppings.length > 0) {
        it.toppings.forEach((top) => {
          msg += `   + ${top.name} (${top.quantity}x @ Rp ${top.sellingPrice.toLocaleString('id-ID')})\n`;
        });
      }
      msg += `   Subtotal: Rp ${it.subtotalPrice.toLocaleString('id-ID')}\n`;
      if (it.itemNotes) msg += `   Catatan: ${it.itemNotes}\n`;
    });

    const txExtraFee = tx.extraFee ?? tx.shippingInfo?.extraFee ?? 0;

    msg += `--------------------------------\n`;
    msg += `Subtotal       : Rp ${tx.subtotal.toLocaleString('id-ID')}\n`;
    if (tx.discountAmount > 0) {
      msg += `Diskon (${tx.discountReason || 'Promo'}): -Rp ${tx.discountAmount.toLocaleString('id-ID')}\n`;
    }
    if (txExtraFee > 0) {
      msg += `Biaya Tambahan : +Rp ${txExtraFee.toLocaleString('id-ID')}\n`;
    }
    msg += `*TOTAL BAYAR   : Rp ${tx.totalAmount.toLocaleString('id-ID')}*\n`;

    if (tx.payment) {
      msg += `Metode Bayar   : ${tx.payment.method.toUpperCase()} (LUNAS)\n`;
      if (tx.payment.method === 'tunai' && tx.payment.cashReceived !== undefined) {
        msg += `Tunai Diterima : Rp ${tx.payment.cashReceived.toLocaleString('id-ID')}\n`;
        msg += `Kembalian      : Rp ${(tx.payment.cashChange || 0).toLocaleString('id-ID')}\n`;
      }
    } else if ((tx.status === 'selesai' || tx.status === 'lunas') && tx.totalAmount === 0) {
      msg += `Metode Bayar   : DISKON 100% / RP 0 (LUNAS)\n`;
    } else {
      msg += `Status Pesanan : ${tx.status.toUpperCase()}\n`;
    }

    if (tx.shippingInfo?.address) {
      msg += `Alamat Kirim   : ${tx.shippingInfo.address}\n`;
    }

    msg += `--------------------------------\n`;
    msg += `Terima kasih telah jajan di Jajanan Kiyaku!\nKunjungi kami kembali ya! ✨`;

    return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
      onClick={handleModalClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white w-full max-w-5xl rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto flex flex-col gap-3.5 text-[#1C1635]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* COMPLETED SUCCESS SCREEN */}
        {completedTx ? (
          <div className="flex flex-col items-center justify-center py-6 text-center max-w-md mx-auto w-full animate-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2.5">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold text-[#1C1635]">
              {completedTx.code}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {completedTx.status === 'draft' ? 'Draft Disimpan' : 'Transaksi Berhasil'} · Total Rp {completedTx.totalAmount.toLocaleString('id-ID')}
            </p>

            {/* Printable Thermal Receipt Box */}
            {(() => {
              const receiptExtraFee = completedTx.extraFee ?? completedTx.shippingInfo?.extraFee ?? 0;
              return (
                <div
                  id="printable-receipt"
                  className="w-full bg-[#FAF7FD] border border-[#DECDF6] rounded-xl p-4 my-3 text-left text-xs text-slate-800 space-y-2 font-['Plus_Jakarta_Sans']"
                >
                  <div className="text-center pb-2 border-b border-dashed border-[#DECDF6]">
                    <h3 className="font-bold text-sm text-[#1C1635]">JAJANAN KIYAKU</h3>
                    <p className="text-[11px] text-slate-500">{completedTx.outlet}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      ID: {completedTx.code} · {completedTx.channelCategory || completedTx.channel}
                      {completedTx.orderSource ? ` (${completedTx.orderSource})` : ''}
                    </p>
                    {completedTx.customerName && (
                      <p className="text-[11px] font-semibold text-[#3C21B7] mt-0.5">
                        {completedTx.customerName}
                      </p>
                    )}
                    {completedTx.shippingInfo?.address && (
                      <p className="text-[10.5px] text-slate-600 mt-0.5">
                        Alamat: {completedTx.shippingInfo.address}
                      </p>
                    )}
                  </div>

                  {/* Items */}
                  <div className="space-y-1.5 border-b border-dashed border-[#DECDF6] pb-2">
                    {completedTx.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between items-start text-xs gap-2">
                        <div>
                          <span>{it.quantity}x {it.productName}</span>
                          {it.toppings && it.toppings.length > 0 && (
                            <div className="text-[10px] text-slate-500 pl-2 mt-0.5">
                              {it.toppings.map((top, ti) => (
                                <div key={ti}>+ {top.name} ({top.quantity}x)</div>
                              ))}
                            </div>
                          )}
                          {it.itemNotes && (
                            <div className="text-[10px] text-slate-400 italic pl-2">
                              Catatan: {it.itemNotes}
                            </div>
                          )}
                        </div>
                        <span className="font-semibold text-slate-800 shrink-0">
                          Rp {it.subtotalPrice.toLocaleString('id-ID')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Total */}
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>Rp {completedTx.subtotal.toLocaleString('id-ID')}</span>
                    </div>
                    {completedTx.discountAmount > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>Diskon{completedTx.discountReason ? ` (${completedTx.discountReason})` : ''}</span>
                        <span>-Rp {completedTx.discountAmount.toLocaleString('id-ID')}</span>
                      </div>
                    )}
                    {receiptExtraFee > 0 && (
                      <div className="flex justify-between text-slate-700">
                        <span>Biaya Tambahan / Ongkir</span>
                        <span>+Rp {receiptExtraFee.toLocaleString('id-ID')}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-sm text-[#1C1635] pt-1 border-t border-slate-200">
                      <span>Total</span>
                      <span>Rp {completedTx.totalAmount.toLocaleString('id-ID')}</span>
                    </div>
                  </div>

                  {completedTx.payment ? (
                    <div className="pt-2 border-t border-dashed border-[#DECDF6] space-y-0.5 text-[11px] text-slate-600">
                      <div className="flex justify-between">
                        <span>Metode Bayar</span>
                        <span className="font-semibold uppercase text-[#3C21B7]">
                          {completedTx.payment.method} (LUNAS)
                        </span>
                      </div>
                      {completedTx.payment.method === 'tunai' &&
                        completedTx.payment.cashReceived !== undefined && (
                          <>
                            <div className="flex justify-between">
                              <span>Tunai Diterima</span>
                              <span>Rp {completedTx.payment.cashReceived.toLocaleString('id-ID')}</span>
                            </div>
                            <div className="flex justify-between text-emerald-700 font-semibold">
                              <span>Kembalian</span>
                              <span>Rp {(completedTx.payment.cashChange || 0).toLocaleString('id-ID')}</span>
                            </div>
                          </>
                        )}
                    </div>
                  ) : (completedTx.status === 'selesai' || completedTx.status === 'lunas') &&
                    completedTx.totalAmount === 0 ? (
                    <div className="pt-2 border-t border-dashed border-[#DECDF6] text-[11px] text-emerald-700 flex justify-between font-semibold">
                      <span>Metode Bayar</span>
                      <span>Diskon 100% (LUNAS · Rp 0)</span>
                    </div>
                  ) : null}
                </div>
              );
            })()}

            {/* Success Actions */}
            <div className="flex items-center justify-center gap-2 mt-2 w-full">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Nota</span>
              </button>

              {completedTx.customerPhone && (
                <a
                  href={getWhatsAppReceiptUrl(completedTx)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleModalClose}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          /* POS FORM SCREEN */
          <>
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <h2 className="text-base font-bold text-[#1C1635]">
                {initialDraft ? `Lanjutkan Draft ${initialDraft.code}` : 'Transaksi Baru'}
              </h2>
              <button
                type="button"
                onClick={handleModalClose}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 2-Column POS Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* LEFT COLUMN: Order Info, Customer Info, Product Catalog */}
              <div className="lg:col-span-7 flex flex-col gap-3">
                {/* 1. INFORMASI PESANAN */}
                <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      Outlet <span className="text-rose-500">*</span>
                    </span>
                    <div className="w-56">
                      <CustomDropdown
                        value={selectedOutlet}
                        onChange={(val) => {
                          setSelectedOutlet(val);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        options={[
                          { value: '', label: 'Pilih Outlet' },
                          ...activeOutlets.map((o) => ({ value: o.name, label: o.name })),
                        ]}
                        compact
                        icon={<Store className="w-3.5 h-3.5 text-[#6C47FF]" />}
                        placeholder="Pilih Outlet"
                        className="w-full text-xs font-semibold"
                      />
                    </div>
                  </div>

                  {/* Kanal Switcher */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleChannelCategoryChange('Offline Store')}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
                        channelCategory === 'Offline Store'
                          ? 'bg-[#3C21B7] text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>Offline Store</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleChannelCategoryChange('Online Store')}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-semibold text-xs transition-all cursor-pointer ${
                        channelCategory === 'Online Store'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Online Store</span>
                    </button>
                  </div>

                  {/* Online Extra Fields */}
                  {channelCategory === 'Online Store' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <label className="text-[10.5px] font-medium text-slate-500 block mb-0.5">
                          Asal Pesanan
                        </label>
                        <select
                          value={onlineOrigin}
                          onChange={(e) => {
                            const nextOrigin = e.target.value;
                            setOnlineOrigin(nextOrigin);
                            if (nextOrigin !== 'WhatsApp') {
                              setExtraFeeInput('');
                            }
                          }}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none"
                        >
                          {ONLINE_ORIGINS.map((orig) => (
                            <option key={orig} value={orig}>{orig}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[10.5px] font-medium text-slate-500 block mb-0.5">
                          Status Awal
                        </label>
                        <select
                          value={orderStatus}
                          onChange={(e) => setOrderStatus(e.target.value as TransactionStatus)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none"
                        >
                          <option value="menunggu_pembayaran">Menunggu Bayar</option>
                          <option value="diproses">Diproses</option>
                          <option value="selesai">Selesai (Lunas)</option>
                        </select>
                      </div>

                      {onlineOrigin === 'WhatsApp' && (
                        <div>
                          <label className="text-[10.5px] font-medium text-slate-500 block mb-0.5">
                            Ongkir WhatsApp (Rp)
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={extraFeeInput}
                            onChange={(e) => setExtraFeeInput(e.target.value)}
                            className={`w-full bg-white border rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none ${
                              pricingValidation.extraFeeError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                            }`}
                          />
                          {pricingValidation.extraFeeError && (
                            <p className="text-[10px] font-semibold text-rose-600 mt-0.5">
                              {pricingValidation.extraFeeError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. PELANGGAN */}
                <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                  <span className="text-xs font-bold text-slate-700 block">
                    Pelanggan <span className="font-normal text-slate-400">(opsional)</span>
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <input
                        type="text"
                        placeholder="Nama pelanggan / meja"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                      />
                    </div>

                    <div>
                      <input
                        type="text"
                        placeholder="Nomor WhatsApp"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. KATALOG PRODUK */}
                <div className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-2.5">
                  <span className="text-xs font-bold text-slate-700 block">Pilih Menu</span>

                  {/* Search and Category Tabs */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Cari produk..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="w-full pl-8 pr-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA]"
                      />
                    </div>

                    <div className="flex items-center gap-1 overflow-x-auto">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            selectedCategory === cat
                              ? 'bg-[#3C21B7] text-white'
                              : 'bg-white text-slate-600 hover:bg-slate-200/70 border border-slate-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Product Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                    {filteredProducts.map((p) => {
                      const price = resolvePosUnitPrice(p, channelCategory);
                      return (
                        <div
                          key={p.id}
                          onClick={() => handleAddProduct(p)}
                          className="bg-white border border-slate-200 hover:border-[#8B63DA] rounded-lg p-2 flex flex-col justify-between cursor-pointer transition-all"
                        >
                          <div>
                            <span className="text-[11px] font-bold text-slate-800 line-clamp-1">
                              {formatProductDisplayName(p)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-1 mt-1 border-t border-slate-100 text-xs">
                            <span className="font-semibold text-[#1C1635]">
                              {p.productKind === 'topping' ||
                              isToppingBasedZeroPriceMenu(p, products, channelCategory)
                                ? 'Sesuai Topping'
                                : `Rp ${price.toLocaleString('id-ID')}`}
                            </span>
                            <span className="text-[11px] font-bold text-[#3C21B7]">
                              +
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {hiddenUnpricedCount > 0 && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                      {hiddenUnpricedCount} produk berharga Rp 0 tidak ditampilkan di POS. Lengkapi harga di halaman Produk & HPP.
                    </p>
                  )}
                </div>
              </div>

              {/* RIGHT COLUMN: POS Cart & Order Summary */}
              <div className="lg:col-span-5 flex flex-col justify-between bg-slate-50/70 rounded-xl border border-slate-200/80 p-3.5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
                    <span className="font-bold text-xs text-[#1C1635]">
                      Pesanan ({cartItems.length})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPaste((v) => !v)}
                        className="flex items-center gap-1 text-[11px] text-[#3C21B7] hover:text-[#2A1585] font-semibold cursor-pointer"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                        <span>Tempel chat WA</span>
                      </button>
                      {cartItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCartItems([]);
                            setAiInfo(null);
                            setParseLogId(null);
                          }}
                          className="text-[11px] text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                        >
                          Hapus Semua
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Paste WhatsApp chat */}
                  {showPaste && (
                    <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1.5">
                      <textarea
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        maxLength={MAX_PASTE_LENGTH}
                        rows={4}
                        placeholder="Tempel chat pesanan WhatsApp di sini..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#8B63DA] resize-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">
                          {pasteText.length}/{MAX_PASTE_LENGTH}
                        </span>
                        <button
                          type="button"
                          disabled={isReadingOrder || pasteText.trim() === ''}
                          onClick={handleReadOrder}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {isReadingOrder && <Loader2 className="w-3 h-3 animate-spin" />}
                          <span>{isReadingOrder ? 'Membaca...' : 'Baca Pesanan'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {aiError && (
                    <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {aiInfo && (aiInfo.unknown.length > 0 || aiInfo.generalNote) && (
                    <div className="p-2 bg-sky-50 border border-sky-200 rounded-lg text-sky-800 text-[11px] space-y-0.5">
                      {aiInfo.unknown.length > 0 && (
                        <p>
                          <span className="font-semibold">Tidak dikenali:</span>{' '}
                          {aiInfo.unknown.join(', ')}
                        </p>
                      )}
                      {aiInfo.generalNote && (
                        <p>
                          <span className="font-semibold">Catatan umum:</span> {aiInfo.generalNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Cart Items List */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {cartItems.length > 0 ? (
                      cartItems.map((item, idx) => (
                        <div
                          key={idx}
                          className={`bg-white p-2 rounded-lg border text-xs space-y-1 ${
                            item.aiReview ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="font-medium text-slate-800 truncate">
                              {item.productName}
                            </span>
                            <span className="font-bold text-slate-900 shrink-0">
                              Rp {item.subtotalPrice.toLocaleString('id-ID')}
                            </span>
                          </div>

                          {item.aiReview && (
                            <div className="text-[10.5px] text-amber-700 flex items-start gap-1">
                              <TriangleAlert className="w-3 h-3 shrink-0 mt-px" />
                              <span>⚠ {item.aiReview.reason}</span>
                            </div>
                          )}
                          {item.itemNotes && (
                            <div className="text-[10.5px] text-slate-400 italic">{item.itemNotes}</div>
                          )}
                          {item.aiReview?.unresolved && (
                            <select
                              value=""
                              onChange={(e) => handleAssignProduct(idx, e.target.value)}
                              className="w-full bg-white border border-amber-300 rounded px-1.5 py-1 text-[11px] text-slate-700"
                            >
                              <option value="">Pilih menu yang sesuai...</option>
                              {availableProducts
                                .filter(
                                  (p) =>
                                    p.productKind !== 'topping' &&
                                    !isToppingBasedZeroPriceMenu(p, products, channelCategory)
                                )
                                .sort((a, b) => {
                                  const needle = item.productName.trim().toLowerCase();
                                  const aMatch = a.name.toLowerCase().includes(needle) ? 0 : 1;
                                  const bMatch = b.name.toLowerCase().includes(needle) ? 0 : 1;
                                  return aMatch - bMatch;
                                })
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {`${formatProductDisplayName(p)} · Rp ${resolvePosUnitPrice(p, channelCategory).toLocaleString('id-ID')}`}
                                  </option>
                                ))}
                            </select>
                          )}

                          {/* Stepper */}
                          <div className="flex items-center justify-between pt-0.5 text-[11px]">
                            <span className="text-slate-400">
                              @ Rp {item.unitPrice.toLocaleString('id-ID')}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQty(idx, -1)}
                                className="w-4 h-4 rounded bg-slate-100 text-slate-600 flex items-center justify-center font-bold"
                              >
                                -
                              </button>
                              <span className="font-bold px-1">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => handleUpdateItemQty(idx, 1)}
                                className="w-4 h-4 rounded bg-slate-100 text-slate-600 flex items-center justify-center font-bold"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                className="w-4 h-4 text-slate-400 hover:text-rose-600 ml-1 flex items-center justify-center"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-6 text-center text-slate-400 text-xs">
                        Belum ada menu dipilih.
                      </div>
                    )}
                  </div>

                  {/* Summary & Payment */}
                  <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
                    {/* Diskon */}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={discountType}
                          onChange={(e) => setDiscountType(e.target.value as 'nominal' | 'percent')}
                          className="bg-white border border-slate-200 rounded px-1.5 py-1 text-[11px] text-slate-700"
                        >
                          <option value="nominal">Rp</option>
                          <option value="percent">%</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          max={discountType === 'percent' ? 100 : undefined}
                          placeholder="Diskon"
                          value={discountValueInput}
                          onChange={(e) => setDiscountValueInput(e.target.value)}
                          className={`w-20 bg-white border rounded px-2 py-1 text-xs text-slate-800 focus:outline-none ${
                            pricingValidation.discountError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                          }`}
                        />
                        <input
                          type="text"
                          placeholder="Keterangan diskon..."
                          value={discountReason}
                          onChange={(e) => setDiscountReason(e.target.value)}
                          className="flex-1 min-w-[120px] bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:outline-none"
                        />
                      </div>
                      {pricingValidation.discountError && (
                        <p className="text-[10.5px] font-semibold text-rose-600">
                          {pricingValidation.discountError}
                        </p>
                      )}
                    </div>

                    {/* Breakdown */}
                    <div className="space-y-1 bg-white p-2.5 rounded-lg border border-slate-200">
                      <div className="flex justify-between text-slate-500 text-[11px]">
                        <span>Subtotal:</span>
                        <span>Rp {subtotal.toLocaleString('id-ID')}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-rose-600 text-[11px]">
                          <span>Diskon:</span>
                          <span>-Rp {discountAmount.toLocaleString('id-ID')}</span>
                        </div>
                      )}
                      {extraFee > 0 && (
                        <div className="flex justify-between text-slate-600 text-[11px]">
                          <span>Ongkir:</span>
                          <span>+Rp {extraFee.toLocaleString('id-ID')}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-sm text-[#1C1635] pt-1 border-t border-slate-100">
                        <span>Total Bayar:</span>
                        <span>Rp {totalAmount.toLocaleString('id-ID')}</span>
                      </div>
                    </div>

                    {/* Payment Selector */}
                    {(orderStatus === 'selesai' || channelCategory === 'Offline Store') &&
                      (totalAmount === 0 && cartItems.length > 0 && pricingValidation.isValid ? (
                        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-medium">
                          Total pembayaran <strong>Rp 0</strong> (Diskon 100%). Transaksi akan dicatat lunas tanpa mutasi saldo kas/bank/QRIS.
                        </div>
                      ) : (
                        <div className="space-y-1.5 pt-1">
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod('tunai');
                              setQrisAdminFeeInput('');
                            }}
                            className={`py-1 rounded-lg text-center font-semibold text-xs border ${
                              paymentMethod === 'tunai'
                                ? 'bg-[#3C21B7] text-white border-[#3C21B7]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            Tunai
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('qris')}
                            className={`py-1 rounded-lg text-center font-semibold text-xs border ${
                              paymentMethod === 'qris'
                                ? 'bg-[#3C21B7] text-white border-[#3C21B7]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            QRIS
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod('transfer');
                              setQrisAdminFeeInput('');
                            }}
                            className={`py-1 rounded-lg text-center font-semibold text-xs border ${
                              paymentMethod === 'transfer'
                                ? 'bg-[#3C21B7] text-white border-[#3C21B7]'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            Transfer
                          </button>
                        </div>

                        {/* Tunai helper */}
                        {paymentMethod === 'tunai' && (
                          <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                placeholder={`Uang diterima`}
                                value={cashReceivedInput}
                                onChange={(e) => setCashReceivedInput(e.target.value)}
                                className="flex-1 bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-xs text-slate-800 font-bold focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setCashReceivedInput(String(totalAmount))}
                                className="px-2 py-0.5 rounded bg-purple-50 text-[#3C21B7] text-[10.5px] font-semibold"
                              >
                                Pas
                              </button>
                            </div>
                            {cashReceivedNum > 0 && (
                              <div className="flex justify-between text-[11px] font-bold text-emerald-700">
                                <span>Kembalian:</span>
                                <span>Rp {cashChange.toLocaleString('id-ID')}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* QRIS Admin Fee helper */}
                        {paymentMethod === 'qris' && (
                          <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1.5">
                            <label className="block text-[10.5px] font-semibold text-slate-600">
                              Biaya Admin QRIS (Rp)
                            </label>
                            <input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={qrisAdminFeeInput}
                              onChange={(e) => setQrisAdminFeeInput(e.target.value)}
                              className={`w-full bg-slate-50 border rounded px-2 py-1 text-xs text-slate-800 font-bold tabular-nums focus:outline-none ${
                                !qrisCalc.isValid ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 focus:border-[#6C47FF]'
                              }`}
                            />
                            {!qrisCalc.isValid ? (
                              <p className="text-[10.5px] font-semibold text-rose-600">
                                {qrisCalc.error}
                              </p>
                            ) : (
                              <div className="flex justify-between text-[11px] font-semibold text-emerald-700 tabular-nums">
                                <span>Dana Bersih Diterima:</span>
                                <span>Rp {qrisCalc.qrisNet.toLocaleString('id-ID')}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5. ACTION BUTTONS */}
                <div className="pt-2 border-t border-slate-200 flex flex-col gap-1.5 mt-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={
                        isSubmitting ||
                        cartItems.length === 0 ||
                        !pricingValidation.isValid ||
                        !orderCartValidation.isValid
                      }
                      onClick={() => executeSave('draft')}
                      className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Simpan Draft
                    </button>

                    <button
                      type="button"
                      disabled={
                        isSubmitting ||
                        cartItems.length === 0 ||
                        !pricingValidation.isValid ||
                        !orderCartValidation.isValid
                      }
                      onClick={() => executeSave('transaksi')}
                      className="py-2 px-3 rounded-xl bg-[#3C21B7] hover:bg-[#3119A3] text-white text-xs font-semibold shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      Simpan Transaksi
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={
                      isSubmitting ||
                      cartItems.length === 0 ||
                      !pricingValidation.isValid ||
                      !orderCartValidation.isValid
                    }
                    onClick={() => executeSave('transaksi_cetak')}
                    className="w-full py-2 px-3 rounded-xl bg-[#EDE7F6] hover:bg-[#E3D8F4] text-[#3C21B7] text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Simpan & Cetak Nota</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Topping Modal */}
            {activeToppingProduct && (
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
                onClick={() => setActiveToppingProduct(null)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  className="bg-white rounded-[24px] p-4 sm:p-5 w-full max-w-sm shadow-2xl border border-slate-100 space-y-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <h3 className="font-bold text-xs text-[#1C1635]">
                      Pilih Topping {activeToppingProduct.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveToppingProduct(null)}
                      className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {getSellableToppingsForPos(activeToppingProduct.toppings).map((top) => {
                      const qty = tempToppingPicks[top.id] || 0;
                      return (
                        <div
                          key={top.id}
                          className="flex items-center justify-between p-2 rounded-lg border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-medium text-slate-800 block">{top.name}</span>
                            <span className="text-[10px] text-slate-400">
                              Rp {top.sellingPrice.toLocaleString('id-ID')}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setTempToppingPicks((prev) => ({
                                  ...prev,
                                  [top.id]: Math.max(0, (prev[top.id] || 0) - 1),
                                }))
                              }
                              className="w-5 h-5 rounded bg-slate-100 text-slate-700 font-bold flex items-center justify-center"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-bold text-xs">{qty}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setTempToppingPicks((prev) => ({
                                  ...prev,
                                  [top.id]: (prev[top.id] || 0) + 1,
                                }))
                              }
                              className="w-5 h-5 rounded bg-[#EDE7F6] text-[#3C21B7] font-bold flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActiveToppingProduct(null)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmToppings}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      Tambahkan
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* CATALOG TOPPING PICKER MODAL FOR RP0 MENU (SEBLAK) */}
            {activeCatalogToppingMenu && (
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-[#1C1635]/60 backdrop-blur-xs animate-in fade-in duration-150 font-['Plus_Jakarta_Sans']"
                onClick={() => setActiveCatalogToppingMenu(null)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  className="bg-white rounded-[24px] p-4 sm:p-5 w-full max-w-sm shadow-2xl border border-slate-100 space-y-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <h3 className="font-bold text-xs text-[#1C1635]">
                      Pilih Topping {formatProductDisplayName(activeCatalogToppingMenu)}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveCatalogToppingMenu(null)}
                      className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <span className="font-semibold text-slate-700">Jumlah Porsi</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCatalogParentQty((q) => Math.max(1, q - 1))}
                        className="w-5 h-5 rounded bg-white border border-slate-200 text-slate-700 font-bold flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-bold">{catalogParentQty}</span>
                      <button
                        type="button"
                        onClick={() => setCatalogParentQty((q) => q + 1)}
                        className="w-5 h-5 rounded bg-[#EDE7F6] text-[#3C21B7] font-bold flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {getValidToppingsForMenu(activeCatalogToppingMenu, products, channelCategory).map((top) => {
                      const qty = catalogToppingPicks[top.id] || 0;
                      const topPrice = resolvePosUnitPrice(top, channelCategory);
                      return (
                        <div
                          key={top.id}
                          className="flex items-center justify-between p-2 rounded-lg border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-medium text-slate-800 block">
                              {formatProductDisplayName(top)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Rp {topPrice.toLocaleString('id-ID')} / {top.salesUnit || 'porsi'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setCatalogToppingPicks((prev) => ({
                                  ...prev,
                                  [top.id]: Math.max(0, (prev[top.id] || 0) - 1),
                                }))
                              }
                              className="w-5 h-5 rounded bg-slate-100 text-slate-700 font-bold flex items-center justify-center"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-bold text-xs">{qty}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setCatalogToppingPicks((prev) => ({
                                  ...prev,
                                  [top.id]: (prev[top.id] || 0) + 1,
                                }))
                              }
                              className="w-5 h-5 rounded bg-[#EDE7F6] text-[#3C21B7] font-bold flex items-center justify-center"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActiveCatalogToppingMenu(null)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmCatalogToppings}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] text-white text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      Tambahkan
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

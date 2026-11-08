<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { ChevronDown, Search, X, Check } from 'lucide-vue-next';
import { useAuthStore } from '../stores/auth';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    disabled?: boolean;
    placeholder?: string;
    customClass?: string;
  }>(),
  {
    modelValue: '',
    disabled: false,
    placeholder: 'Indicatif',
    customClass: '',
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'change', value: string): void;
}>();

const authStore = useAuthStore();

export interface CountryItem {
  code: string;
  name: string;
  dial: string;
  flag: string;
}

// Complete list of world country dial codes
const rawCountries: CountryItem[] = [
  // Common & Maghreb / Middle East / Europe first for quick access
  { code: 'TN', name: 'Tunisie', dial: '+216', flag: '🇹🇳' },
  { code: 'FR', name: 'France', dial: '+33', flag: '🇫🇷' },
  { code: 'DZ', name: 'Algérie', dial: '+213', flag: '🇩🇿' },
  { code: 'MA', name: 'Maroc', dial: '+212', flag: '🇲🇦' },
  { code: 'LY', name: 'Libye', dial: '+218', flag: '🇱🇾' },
  { code: 'IT', name: 'Italie', dial: '+39', flag: '🇮🇹' },
  { code: 'DE', name: 'Allemagne', dial: '+49', flag: '🇩🇪' },
  { code: 'ES', name: 'Espagne', dial: '+34', flag: '🇪🇸' },
  { code: 'GB', name: 'Royaume-Uni', dial: '+44', flag: '🇬🇧' },
  { code: 'US', name: 'États-Unis', dial: '+1', flag: '🇺🇸' },
  { code: 'CA', name: 'Canada', dial: '+1', flag: '🇨🇦' },
  { code: 'BE', name: 'Belgique', dial: '+32', flag: '🇧🇪' },
  { code: 'CH', name: 'Suisse', dial: '+41', flag: '🇨🇭' },
  { code: 'SA', name: 'Arabie Saoudite', dial: '+966', flag: '🇸🇦' },
  { code: 'AE', name: 'Émirats Arabes Unis', dial: '+971', flag: '🇦🇪' },
  { code: 'QA', name: 'Qatar', dial: '+974', flag: '🇶🇦' },
  { code: 'KW', name: 'Koweït', dial: '+965', flag: '🇰🇼' },
  { code: 'TR', name: 'Turquie', dial: '+90', flag: '🇹🇷' },
  { code: 'EG', name: 'Égypte', dial: '+20', flag: '🇪🇬' },

  // Rest of World (Alphabetical / Standard ITU-T)
  { code: 'AF', name: 'Afghanistan', dial: '+93', flag: '🇦🇫' },
  { code: 'ZA', name: 'Afrique du Sud', dial: '+27', flag: '🇿🇦' },
  { code: 'AL', name: 'Albanie', dial: '+355', flag: '🇦🇱' },
  { code: 'AD', name: 'Andorre', dial: '+376', flag: '🇦🇩' },
  { code: 'AO', name: 'Angola', dial: '+244', flag: '🇦🇴' },
  { code: 'AI', name: 'Anguilla', dial: '+1264', flag: '🇦🇮' },
  { code: 'AG', name: 'Antigua-et-Barbuda', dial: '+1268', flag: '🇦🇬' },
  { code: 'AR', name: 'Argentine', dial: '+54', flag: '🇦🇷' },
  { code: 'AM', name: 'Arménie', dial: '+374', flag: '🇦🇲' },
  { code: 'AW', name: 'Aruba', dial: '+297', flag: '🇦🇼' },
  { code: 'AU', name: 'Australie', dial: '+61', flag: '🇦🇺' },
  { code: 'AT', name: 'Autriche', dial: '+43', flag: '🇦🇹' },
  { code: 'AZ', name: 'Azerbaïdjan', dial: '+994', flag: '🇦🇿' },
  { code: 'BS', name: 'Bahamas', dial: '+1242', flag: '🇧🇸' },
  { code: 'BH', name: 'Bahreïn', dial: '+973', flag: '🇧🇭' },
  { code: 'BD', name: 'Bangladesh', dial: '+880', flag: '🇧🇩' },
  { code: 'BB', name: 'Barbade', dial: '+1246', flag: '🇧🇧' },
  { code: 'BZ', name: 'Belize', dial: '+501', flag: '🇧🇿' },
  { code: 'BJ', name: 'Bénin', dial: '+229', flag: '🇧🇯' },
  { code: 'BM', name: 'Bermudes', dial: '+1441', flag: '🇧🇲' },
  { code: 'BT', name: 'Bhoutan', dial: '+975', flag: '🇧🇹' },
  { code: 'BY', name: 'Biélorussie', dial: '+375', flag: '🇧🇾' },
  { code: 'MM', name: 'Birmanie (Myanmar)', dial: '+95', flag: '🇲🇲' },
  { code: 'BO', name: 'Bolivie', dial: '+591', flag: '🇧🇴' },
  { code: 'BA', name: 'Bosnie-Herzégovine', dial: '+387', flag: '🇧🇦' },
  { code: 'BW', name: 'Botswana', dial: '+267', flag: '🇧🇼' },
  { code: 'BR', name: 'Brésil', dial: '+55', flag: '🇧🇷' },
  { code: 'BN', name: 'Brunei', dial: '+673', flag: '🇧🇳' },
  { code: 'BG', name: 'Bulgarie', dial: '+359', flag: '🇧🇬' },
  { code: 'BF', name: 'Burkina Faso', dial: '+226', flag: '🇧🇫' },
  { code: 'BI', name: 'Burundi', dial: '+257', flag: '🇧🇮' },
  { code: 'KH', name: 'Cambodge', dial: '+855', flag: '🇰🇭' },
  { code: 'CM', name: 'Cameroun', dial: '+237', flag: '🇨🇲' },
  { code: 'CV', name: 'Cap-Vert', dial: '+238', flag: '🇨🇻' },
  { code: 'CL', name: 'Chili', dial: '+56', flag: '🇨🇱' },
  { code: 'CN', name: 'Chine', dial: '+86', flag: '🇨🇳' },
  { code: 'CY', name: 'Chypre', dial: '+357', flag: '🇨🇾' },
  { code: 'CO', name: 'Colombie', dial: '+57', flag: '🇨🇴' },
  { code: 'KM', name: 'Comores', dial: '+269', flag: '🇰🇲' },
  { code: 'CG', name: 'Congo-Brazzaville', dial: '+242', flag: '🇨🇬' },
  { code: 'CD', name: 'Congo-Kinshasa', dial: '+243', flag: '🇨🇩' },
  { code: 'KP', name: 'Corée du Nord', dial: '+850', flag: '🇰🇵' },
  { code: 'KR', name: 'Corée du Sud', dial: '+82', flag: '🇰🇷' },
  { code: 'CR', name: 'Costa Rica', dial: '+506', flag: '🇨🇷' },
  { code: 'CI', name: "Côte d'Ivoire", dial: '+225', flag: '🇨🇮' },
  { code: 'HR', name: 'Croatie', dial: '+385', flag: '🇭🇷' },
  { code: 'CU', name: 'Cuba', dial: '+53', flag: '🇨🇺' },
  { code: 'CW', name: 'Curaçao', dial: '+599', flag: '🇨🇼' },
  { code: 'DK', name: 'Danemark', dial: '+45', flag: '🇩🇰' },
  { code: 'DJ', name: 'Djibouti', dial: '+253', flag: '🇩🇯' },
  { code: 'DM', name: 'Dominique', dial: '+1767', flag: '🇩🇲' },
  { code: 'EC', name: 'Équateur', dial: '+593', flag: '🇪🇨' },
  { code: 'ER', name: 'Érythrée', dial: '+291', flag: '🇪🇷' },
  { code: 'EE', name: 'Estonie', dial: '+372', flag: '🇪🇪' },
  { code: 'SZ', name: 'Eswatini', dial: '+268', flag: '🇸🇿' },
  { code: 'ET', name: 'Éthiopie', dial: '+251', flag: '🇪🇹' },
  { code: 'FJ', name: 'Fidji', dial: '+679', flag: '🇫🇯' },
  { code: 'FI', name: 'Finlande', dial: '+358', flag: '🇫🇮' },
  { code: 'GA', name: 'Gabon', dial: '+241', flag: '🇬🇦' },
  { code: 'GM', name: 'Gambie', dial: '+220', flag: '🇬🇲' },
  { code: 'GE', name: 'Géorgie', dial: '+995', flag: '🇬🇪' },
  { code: 'GH', name: 'Ghana', dial: '+233', flag: '🇬🇭' },
  { code: 'GI', name: 'Gibraltar', dial: '+350', flag: '🇬🇮' },
  { code: 'GR', name: 'Grèce', dial: '+30', flag: '🇬🇷' },
  { code: 'GD', name: 'Grenade', dial: '+1473', flag: '🇬🇩' },
  { code: 'GL', name: 'Groenland', dial: '+299', flag: '🇬🇱' },
  { code: 'GP', name: 'Guadeloupe', dial: '+590', flag: '🇬🇵' },
  { code: 'GU', name: 'Guam', dial: '+1671', flag: '🇬🇺' },
  { code: 'GT', name: 'Guatemala', dial: '+502', flag: '🇬🇹' },
  { code: 'GN', name: 'Guinée', dial: '+224', flag: '🇬🇳' },
  { code: 'GQ', name: 'Guinée équatoriale', dial: '+240', flag: '🇬🇶' },
  { code: 'GW', name: 'Guinée-Bissau', dial: '+245', flag: '🇬🇼' },
  { code: 'GY', name: 'Guyana', dial: '+592', flag: '🇬🇾' },
  { code: 'GF', name: 'Guyane française', dial: '+594', flag: '🇬🇫' },
  { code: 'HT', name: 'Haïti', dial: '+509', flag: '🇭🇹' },
  { code: 'HN', name: 'Honduras', dial: '+504', flag: '🇭🇳' },
  { code: 'HK', name: 'Hong Kong', dial: '+852', flag: '🇭🇰' },
  { code: 'HU', name: 'Hongrie', dial: '+36', flag: '🇭🇺' },
  { code: 'IN', name: 'Inde', dial: '+91', flag: '🇮🇳' },
  { code: 'ID', name: 'Indonésie', dial: '+62', flag: '🇮🇩' },
  { code: 'IQ', name: 'Irak', dial: '+964', flag: '🇮🇶' },
  { code: 'IR', name: 'Iran', dial: '+98', flag: '🇮🇷' },
  { code: 'IE', name: 'Irlande', dial: '+353', flag: '🇮🇪' },
  { code: 'IS', name: 'Islande', dial: '+354', flag: '🇮🇸' },
  { code: 'IL', name: 'Israël', dial: '+972', flag: '🇮🇱' },
  { code: 'JM', name: 'Jamaïque', dial: '+1876', flag: '🇯🇲' },
  { code: 'JP', name: 'Japon', dial: '+81', flag: '🇯🇵' },
  { code: 'JO', name: 'Jordanie', dial: '+962', flag: '🇯🇴' },
  { code: 'KZ', name: 'Kazakhstan', dial: '+7', flag: '🇰🇿' },
  { code: 'KE', name: 'Kenya', dial: '+254', flag: '🇰🇪' },
  { code: 'KG', name: 'Kirghizistan', dial: '+996', flag: '🇰🇬' },
  { code: 'KI', name: 'Kiribati', dial: '+686', flag: '🇰🇮' },
  { code: 'XK', name: 'Kosovo', dial: '+383', flag: '🇽🇰' },
  { code: 'LA', name: 'Laos', dial: '+856', flag: '🇱🇦' },
  { code: 'LS', name: 'Lesotho', dial: '+266', flag: '🇱🇸' },
  { code: 'LV', name: 'Lettonie', dial: '+371', flag: '🇱🇻' },
  { code: 'LB', name: 'Liban', dial: '+961', flag: '🇱🇧' },
  { code: 'LR', name: 'Libéria', dial: '+231', flag: '🇱🇷' },
  { code: 'LI', name: 'Liechtenstein', dial: '+423', flag: '🇱🇮' },
  { code: 'LT', name: 'Lituanie', dial: '+370', flag: '🇱🇹' },
  { code: 'LU', name: 'Luxembourg', dial: '+352', flag: '🇱🇺' },
  { code: 'MO', name: 'Macao', dial: '+853', flag: '🇲🇴' },
  { code: 'MK', name: 'Macédoine du Nord', dial: '+389', flag: '🇲🇰' },
  { code: 'MG', name: 'Madagascar', dial: '+261', flag: '🇲🇬' },
  { code: 'MY', name: 'Malaisie', dial: '+60', flag: '🇲🇾' },
  { code: 'MW', name: 'Malawi', dial: '+265', flag: '🇲🇼' },
  { code: 'MV', name: 'Maldives', dial: '+960', flag: '🇲🇻' },
  { code: 'ML', name: 'Mali', dial: '+223', flag: '🇲🇱' },
  { code: 'MT', name: 'Malte', dial: '+356', flag: '🇲🇹' },
  { code: 'MQ', name: 'Martinique', dial: '+596', flag: '🇲🇶' },
  { code: 'MU', name: 'Maurice', dial: '+230', flag: '🇲🇺' },
  { code: 'MR', name: 'Mauritanie', dial: '+222', flag: '🇲🇷' },
  { code: 'YT', name: 'Mayotte', dial: '+262', flag: '🇾🇹' },
  { code: 'MX', name: 'Mexique', dial: '+52', flag: '🇲🇽' },
  { code: 'MD', name: 'Moldavie', dial: '+373', flag: '🇲🇩' },
  { code: 'MC', name: 'Monaco', dial: '+377', flag: '🇲🇨' },
  { code: 'MN', name: 'Mongolie', dial: '+976', flag: '🇲🇳' },
  { code: 'ME', name: 'Monténégro', dial: '+382', flag: '🇲🇪' },
  { code: 'MS', name: 'Montserrat', dial: '+1664', flag: '🇲🇸' },
  { code: 'MZ', name: 'Mozambique', dial: '+258', flag: '🇲🇿' },
  { code: 'NA', name: 'Namibie', dial: '+264', flag: '🇳🇦' },
  { code: 'NP', name: 'Népal', dial: '+977', flag: '🇳🇵' },
  { code: 'NI', name: 'Nicaragua', dial: '+505', flag: '🇳🇮' },
  { code: 'NE', name: 'Niger', dial: '+227', flag: '🇳🇪' },
  { code: 'NG', name: 'Nigeria', dial: '+234', flag: '🇳🇬' },
  { code: 'NO', name: 'Norvège', dial: '+47', flag: '🇳🇴' },
  { code: 'NC', name: 'Nouvelle-Calédonie', dial: '+687', flag: '🇳🇨' },
  { code: 'NZ', name: 'Nouvelle-Zélande', dial: '+64', flag: '🇳🇿' },
  { code: 'OM', name: 'Oman', dial: '+968', flag: '🇴🇲' },
  { code: 'UG', name: 'Ouganda', dial: '+256', flag: '🇺🇬' },
  { code: 'UZ', name: 'Ouzbékistan', dial: '+998', flag: '🇺🇿' },
  { code: 'PK', name: 'Pakistan', dial: '+92', flag: '🇵🇰' },
  { code: 'PS', name: 'Palestine', dial: '+970', flag: '🇵🇸' },
  { code: 'PA', name: 'Panama', dial: '+507', flag: '🇵🇦' },
  { code: 'PG', name: 'Papouasie-Nouvelle-Guinée', dial: '+675', flag: '🇵🇬' },
  { code: 'PY', name: 'Paraguay', dial: '+595', flag: '🇵🇾' },
  { code: 'NL', name: 'Pays-Bas', dial: '+31', flag: '🇳🇱' },
  { code: 'PE', name: 'Pérou', dial: '+51', flag: '🇵🇪' },
  { code: 'PH', name: 'Philippines', dial: '+63', flag: '🇵🇭' },
  { code: 'PL', name: 'Pologne', dial: '+48', flag: '🇵🇱' },
  { code: 'PF', name: 'Polynésie française', dial: '+689', flag: '🇵🇫' },
  { code: 'PR', name: 'Porto Rico', dial: '+1787', flag: '🇵🇷' },
  { code: 'PT', name: 'Portugal', dial: '+351', flag: '🇵🇹' },
  { code: 'CF', name: 'République centrafricaine', dial: '+236', flag: '🇨🇫' },
  { code: 'DO', name: 'République dominicaine', dial: '+1809', flag: '🇩🇴' },
  { code: 'CZ', name: 'République tchèque', dial: '+420', flag: '🇨🇿' },
  { code: 'RE', name: 'Réunion', dial: '+262', flag: '🇷🇪' },
  { code: 'RO', name: 'Roumanie', dial: '+40', flag: '🇷🇴' },
  { code: 'RU', name: 'Russie', dial: '+7', flag: '🇷🇺' },
  { code: 'RW', name: 'Rwanda', dial: '+250', flag: '🇷🇼' },
  { code: 'SN', name: 'Sénégal', dial: '+221', flag: '🇸🇳' },
  { code: 'RS', name: 'Serbie', dial: '+381', flag: '🇷🇸' },
  { code: 'SC', name: 'Seychelles', dial: '+248', flag: '🇸🇨' },
  { code: 'SL', name: 'Sierra Leone', dial: '+232', flag: '🇸🇱' },
  { code: 'SG', name: 'Singapour', dial: '+65', flag: '🇸🇬' },
  { code: 'SK', name: 'Slovaquie', dial: '+421', flag: '🇸🇰' },
  { code: 'SI', name: 'Slovénie', dial: '+386', flag: '🇸🇮' },
  { code: 'SO', name: 'Somalie', dial: '+252', flag: '🇸🇴' },
  { code: 'SD', name: 'Soudan', dial: '+249', flag: '🇸🇩' },
  { code: 'SS', name: 'Soudan du Sud', dial: '+211', flag: '🇸🇸' },
  { code: 'LK', name: 'Sri Lanka', dial: '+94', flag: '🇱🇰' },
  { code: 'SE', name: 'Suède', dial: '+46', flag: '🇸🇪' },
  { code: 'SY', name: 'Syrie', dial: '+963', flag: '🇸🇾' },
  { code: 'TJ', name: 'Tadjikistan', dial: '+992', flag: '🇹🇯' },
  { code: 'TW', name: 'Taïwan', dial: '+886', flag: '🇹🇼' },
  { code: 'TZ', name: 'Tanzanie', dial: '+255', flag: '🇹🇿' },
  { code: 'TD', name: 'Tchad', dial: '+235', flag: '🇹🇩' },
  { code: 'TH', name: 'Thaïlande', dial: '+66', flag: '🇹🇭' },
  { code: 'TG', name: 'Togo', dial: '+228', flag: '🇹🇬' },
  { code: 'TT', name: 'Trinité-et-Tobago', dial: '+1868', flag: '🇹🇹' },
  { code: 'TM', name: 'Turkménistan', dial: '+993', flag: '🇹🇲' },
  { code: 'UA', name: 'Ukraine', dial: '+380', flag: '🇺🇦' },
  { code: 'UY', name: 'Uruguay', dial: '+598', flag: '🇺🇾' },
  { code: 'VU', name: 'Vanuatu', dial: '+678', flag: '🇻🇺' },
  { code: 'VE', name: 'Venezuela', dial: '+58', flag: '🇻🇪' },
  { code: 'VN', name: 'Vietnam', dial: '+84', flag: '🇻🇳' },
  { code: 'YE', name: 'Yémen', dial: '+967', flag: '🇾🇪' },
  { code: 'ZM', name: 'Zambie', dial: '+260', flag: '🇿🇲' },
  { code: 'ZW', name: 'Zimbabwe', dial: '+263', flag: '🇿🇼' },
];

const allowEmptyPhone = computed(() => authStore.isAdmin || authStore.isSuperAdmin);

// Special admin empty phone country code item
const emptyPhoneCountryItem: CountryItem = {
  code: '000',
  name: 'Sans téléphone',
  dial: '000',
  flag: '🏳️',
};

const allCountries = computed<CountryItem[]>(() => {
  if (allowEmptyPhone.value) {
    return [emptyPhoneCountryItem, ...rawCountries];
  }
  return rawCountries;
});

const isOpen = ref(false);
const search = ref('');
const searchInputRef = ref<HTMLInputElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);
const listContainerRef = ref<HTMLElement | null>(null);
const highlightedIndex = ref(0);

// Key buffer for direct keyboard typing on trigger or focused component
let keyBuffer = '';
let keyTimer: any = null;

const selectedCountry = computed(() => {
  const current = (props.modelValue || '').trim();
  if (!current) return null;
  // Match 000 or +000
  if (current === '000' || current === '+000') {
    return emptyPhoneCountryItem;
  }
  // Match dial
  const found = allCountries.value.find(
    (c) => c.dial === current || c.dial === `+${current.replace(/^\+/, '')}`
  );
  return found || { code: '??', name: 'Autre', dial: current, flag: '🌐' };
});

const filteredCountries = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return allCountries.value;

  const cleanDigits = q.replace(/[^0-9]/g, '');

  return allCountries.value.filter((c) => {
    const dialDigits = c.dial.replace(/[^0-9]/g, '');
    const nameMatch = c.name.toLowerCase().includes(q);
    const codeMatch = c.code.toLowerCase().includes(q);
    const dialMatch = c.dial.toLowerCase().includes(q);
    const digitsMatch = cleanDigits ? dialDigits.startsWith(cleanDigits) : false;

    return nameMatch || codeMatch || dialMatch || digitsMatch;
  });
});

const selectCountry = (dial: string) => {
  emit('update:modelValue', dial);
  emit('change', dial);
  isOpen.value = false;
  search.value = '';
};

const toggleOpen = () => {
  if (props.disabled) return;
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    highlightedIndex.value = 0;
    search.value = '';
    nextTick(() => {
      searchInputRef.value?.focus();
    });
  }
};

const close = () => {
  isOpen.value = false;
  search.value = '';
};

// Keyboard search logic (relative to keyboard numbers or letters)
const handleKeySearch = (key: string) => {
  keyBuffer += key;
  clearTimeout(keyTimer);
  keyTimer = setTimeout(() => {
    keyBuffer = '';
  }, 900);

  const cleanDigits = keyBuffer.replace(/[^0-9]/g, '');

  // Super Admin 000 check
  if (authStore.isSuperAdmin && cleanDigits === '000') {
    selectCountry('000');
    return;
  }

  // Find country matching dial digits
  if (cleanDigits) {
    // 1. Exact dial digits match (e.g. "216" -> "+216")
    let match = allCountries.value.find(
      (c) => c.dial.replace(/[^0-9]/g, '') === cleanDigits
    );
    // 2. Prefix dial digits match (e.g. typing "21" -> matches Tunisia "+216" or Algeria "+213")
    if (!match) {
      match = allCountries.value.find((c) =>
        c.dial.replace(/[^0-9]/g, '').startsWith(cleanDigits)
      );
    }
    if (match) {
      selectCountry(match.dial);
      return;
    }
  }

  // If typing text: match country name
  if (keyBuffer.length > 0 && !cleanDigits) {
    const match = allCountries.value.find((c) =>
      c.name.toLowerCase().startsWith(keyBuffer.toLowerCase())
    );
    if (match) {
      selectCountry(match.dial);
    }
  }
};

const onTriggerKeyDown = (e: KeyboardEvent) => {
  if (props.disabled) return;

  // If numbers typed: run keyboard search
  if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    handleKeySearch(e.key);
    return;
  }

  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggleOpen();
    return;
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!isOpen.value) {
      toggleOpen();
    }
  }
};

const onSearchKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (highlightedIndex.value < filteredCountries.value.length - 1) {
      highlightedIndex.value++;
      scrollToHighlighted();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (highlightedIndex.value > 0) {
      highlightedIndex.value--;
      scrollToHighlighted();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const item = filteredCountries.value[highlightedIndex.value] || filteredCountries.value[0];
    if (item) {
      selectCountry(item.dial);
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    close();
  }
};

const scrollToHighlighted = () => {
  nextTick(() => {
    if (!listContainerRef.value) return;
    const items = listContainerRef.value.querySelectorAll('.country-option-item');
    const target = items[highlightedIndex.value] as HTMLElement;
    if (target) {
      target.scrollIntoView({ block: 'nearest' });
    }
  });
};

// Close on outside click
const handleClickOutside = (e: MouseEvent) => {
  if (containerRef.value && !containerRef.value.contains(e.target as Node)) {
    close();
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  clearTimeout(keyTimer);
});
</script>

<template>
  <div ref="containerRef" class="relative inline-block text-left" :class="customClass">
    <!-- Trigger Button -->
    <button
      type="button"
      @click="toggleOpen"
      @keydown="onTriggerKeyDown"
      :disabled="disabled"
      class="h-10 sm:h-12 w-28 shrink-0 flex items-center justify-between gap-1.5 px-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white text-slate-800 font-bold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed select-none"
      :title="selectedCountry ? `${selectedCountry.name} (${selectedCountry.dial})` : 'Sélectionner l\'indicatif pays'"
    >
      <div class="flex items-center gap-1.5 overflow-hidden">
        <span v-if="selectedCountry" class="text-base leading-none shrink-0">{{ selectedCountry.flag }}</span>
        <span v-if="selectedCountry" class="font-black font-mono tracking-tight text-slate-900 truncate">
          {{ selectedCountry.dial }}
        </span>
        <span v-else class="text-slate-400 font-medium text-xs truncate">
          {{ placeholder }}
        </span>
      </div>
      <ChevronDown
        class="w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200"
        :class="{ 'rotate-180 text-indigo-600': isOpen }"
      />
    </button>

    <!-- Dropdown Popover -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="transform scale-95 opacity-0 -translate-y-1"
      enter-to-class="transform scale-100 opacity-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="transform scale-100 opacity-100 translate-y-0"
      leave-to-class="transform scale-95 opacity-0 -translate-y-1"
    >
      <div
        v-if="isOpen"
        class="absolute left-0 top-full mt-1.5 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200/80 z-[120] overflow-hidden flex flex-col max-h-[340px] animate-in fade-in"
      >
        <!-- Search Input Header -->
        <div class="p-2.5 border-b border-slate-100 bg-slate-50/60 sticky top-0 z-10">
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              ref="searchInputRef"
              v-model="search"
              @keydown="onSearchKeyDown"
              type="text"
              placeholder="Ex: 216, France, +33..."
              class="w-full h-8 pl-8 pr-7 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30"
            />
            <button
              v-if="search"
              @click="search = ''"
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
            >
              <X class="w-3 h-3" />
            </button>
          </div>
          <div class="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-1 px-1">
            Tapez un indicatif ou pays
          </div>
        </div>

        <!-- Super Admin Shortcut Badge if super admin -->
        <div
          v-if="allowEmptyPhone && !search"
          @click="selectCountry('000')"
          class="mx-2 mt-2 p-2 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-900 cursor-pointer flex items-center justify-between text-xs font-bold transition-colors"
        >
          <div class="flex items-center gap-2">
            <span class="text-base">🏳️</span>
            <div>
              <div class="font-black text-amber-950 flex items-center gap-1.5">
                <span>000</span>
                <span class="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.2 rounded font-mono font-bold">Sans tél</span>
              </div>
              <div class="text-[9px] text-amber-700 font-medium">Pour Administrateur &amp; Super Admin</div>
            </div>
          </div>
          <Check v-if="props.modelValue === '000' || props.modelValue === '+000'" class="w-4 h-4 text-amber-600" />
        </div>

        <!-- Country List -->
        <div ref="listContainerRef" class="overflow-y-auto flex-1 p-1 divide-y divide-slate-50">
          <div
            v-for="(c, idx) in filteredCountries"
            :key="c.code + c.dial"
            @click="selectCountry(c.dial)"
            @mouseenter="highlightedIndex = idx"
            :class="[
              'country-option-item flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors',
              (props.modelValue === c.dial || (c.code === '000' && (props.modelValue === '000' || props.modelValue === '+000')))
                ? 'bg-indigo-50 text-indigo-700 font-bold'
                : highlightedIndex === idx
                ? 'bg-slate-100 text-slate-900 font-medium'
                : 'text-slate-700 hover:bg-slate-50'
            ]"
          >
            <div class="flex items-center gap-2.5 truncate pr-2">
              <span class="text-base shrink-0 leading-none">{{ c.flag }}</span>
              <span class="truncate">{{ c.name }}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="font-mono font-black text-xs text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                {{ c.dial }}
              </span>
              <Check
                v-if="props.modelValue === c.dial || (c.code === '000' && (props.modelValue === '000' || props.modelValue === '+000'))"
                class="w-3.5 h-3.5 text-indigo-600 shrink-0"
              />
            </div>
          </div>

          <div v-if="filteredCountries.length === 0" class="py-6 text-center text-xs text-slate-400">
            Aucun indicatif trouvé pour "{{ search }}"
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

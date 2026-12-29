import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useComptabiliteLock } from '@/composables/useComptabiliteLock';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/Login.vue'),
      meta: { public: true, title: 'Connexion' }
    },
    {
      path: '/',
      name: 'dashboard',
      component: () => import('../views/DashboardView.vue'),
      meta: { title: 'Tableau de Bord' }
    },
    {
      path: '/availability',
      name: 'availability',
      component: () => import('../views/AvailabilityView.vue'),
      meta: { title: 'Disponibilité' }
    },
    {
      path: '/users',
      name: 'users',
      component: () => import('../views/UserManagementView.vue'),
      meta: { admin: true, title: 'Personnel' }
    },
    {
      path: '/cars',
      name: 'cars',
      component: () => import('../views/CarListView.vue'),
      meta: { title: 'Flotte' }
    },
    {
      path: '/cars/:id',
      name: 'car-detail',
      component: () => import('../views/CarDetailView.vue')
    },
    {
      path: '/fleet-map',
      redirect: '/'
    },
    {
      path: '/clients',
      name: 'clients',
      component: () => import('../views/ClientListView.vue'),
      meta: { title: 'Clients' }
    },
    {
      path: '/clients/:id',
      name: 'client-detail',
      component: () => import('../views/ClientDetailView.vue')
    },
    {
      path: '/contrats',
      name: 'contrats',
      component: () => import('../views/ContratListView.vue'),
      meta: { title: 'Contrats' }
    },
    {
      path: '/contrats/new',
      name: 'contrat-new',
      component: () => import('../views/ContratFormView.vue')
    },
    {
      path: '/contrats/:id',
      name: 'contrat-detail',
      component: () => import('../views/ContratDetailView.vue')
    },
    {
      path: '/reservations',
      name: 'reservations',
      component: () => import('../views/ReservationListView.vue'),
      meta: { title: 'Réservations' }
    },
    {
      path: '/transfers',
      name: 'transfers',
      component: () => import('../views/TransferListView.vue'),
      meta: { title: 'Transferts & Excursions' }
    },
    {
      path: '/transfers/:id',
      name: 'transfer-detail',
      component: () => import('../views/TransferDetailView.vue'),
      meta: { title: 'Détails Transfert / Excursion' }
    },
    {
      path: '/depenses',
      name: 'depenses',
      redirect: { path: '/comptabilite', query: { tab: 'depenses' } }
    },
    {
      path: '/comptabilite',
      name: 'accounting',
      component: () => import('../views/ComptabiliteView.vue'),
      meta: { title: 'Comptabilité' }
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/SettingsView.vue'),
      meta: { title: 'Paramètres' }
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
      meta: { title: 'Mon profil' }
    },
    {
      path: '/agences',
      name: 'agences',
      component: () => import('../views/AgenceView.vue'),
      meta: { admin: true, title: 'Agences' }
    },
    {
      path: '/agences/:id',
      name: 'agence-detail',
      component: () => import('../views/AgenceDetailView.vue'),
      meta: { admin: true, title: 'Profil Agence' }
    },
    {
      path: '/carnets/:id',
      name: 'carnet-detail',
      component: () => import('../views/CarnetDetailView.vue'),
      meta: { admin: true, title: 'Détails du Carnet' }
    },
    {
      path: '/logs',
      name: 'logs',
      component: () => import('../views/LogsView.vue'),
      meta: { superAdmin: true, title: 'Logs' }
    }
  ]
});

router.beforeEach((to) => {
  const authStore = useAuthStore();

  // Enforce 3h forced auto logout check on navigation
  if (authStore.isAuthenticated && authStore.checkSessionExpiration()) {
    return { name: 'login', query: { expired: '3h' } };
  }

  const isAuthenticated = authStore.isAuthenticated;
  const isAdmin = authStore.isAdmin;

  // Set page title
  const baseTitle = 'RentCar';
  const pageTitle = to.meta.title as string;
  document.title = pageTitle ? `${pageTitle} | ${baseTitle}` : baseTitle;

  if (to.meta.public) {
    if (isAuthenticated) return { name: 'dashboard' };
    return true;
  } else {
    if (!isAuthenticated) return { name: 'login' };
    if (to.meta.admin && !isAdmin) return { name: 'dashboard' };
    if (to.meta.superAdmin && !authStore.isSuperAdmin) return { name: 'dashboard' };
    return true;
  }
});

router.afterEach((to) => {
  // Lock Comptabilité whenever leaving the /comptabilite route
  if (to.path !== '/comptabilite') {
    const { lock } = useComptabiliteLock();
    lock();
  }
});

export default router;

import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '../api/client'

const routes = [
  {
    path: '/',
    component: () => import('../views/Welcome.vue'),
  },
  {
    path: '/login',
    component: () => import('../views/Login.vue'),
    meta: { guest: true },
  },
  {
    path: '/register',
    component: () => import('../views/Register.vue'),
    meta: { guest: true },
  },
  {
    path: '/word',
    component: () => import('../views/Vocabulary.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/exercise',
    component: () => import('../views/Exercise.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/exercise/wrong',
    component: () => import('../views/WrongBook.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/user',
    component: () => import('../views/UserCenter.vue'),
    meta: { requiresAuth: true },
  },
  {
    // 注销走独立页面：整页放警告，视觉上更「重」，降低误点概率
    path: '/user/delete',
    component: () => import('../views/DeleteAccount.vue'),
    meta: { requiresAuth: true },
  },
  // 公开页面：备案要求可访问，无需登录
  {
    path: '/privacy',
    component: () => import('../views/Privacy.vue'),
  },
  {
    path: '/contact',
    component: () => import('../views/Contact.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const token = getToken()

  if (to.meta.requiresAuth && !token) {
    next('/login')
  } else if (to.meta.guest && token) {
    next('/')
  } else {
    next()
  }
})

export default router

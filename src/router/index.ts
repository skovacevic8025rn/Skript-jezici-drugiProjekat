import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import LoginView from '../views/LoginView.vue'
import RegisterView from '../views/RegisterView.vue'
import GalleryView from '../views/GalleryView.vue'
import ImageView from '../views/ImageView.vue'
import DrawView from '../views/DrawView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
    { path: '/gallery', name: 'gallery', component: GalleryView },
    { path: '/gallery/:id', name: 'image', component: ImageView },
    { path: '/new', name: 'draw', component: DrawView },
    { path: '/logout', name: 'logout', redirect: '/' },
    { path: '/draw/:id', name: 'draw-existing', component: DrawView },
  ],
})

export default router
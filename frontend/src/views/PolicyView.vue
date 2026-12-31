<script setup lang="ts">
import { useRoute } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'

const route = useRoute()
</script>

<template>
  <main :key="route.path" class="policy surface-card">
    <BrandLogo />
    <h1>{{ route.meta.title }}</h1>
    <template v-if="route.name === 'terms'">
      <h2>使用学搭</h2>
      <p>学搭提供学习计划、打卡、搭子推荐与小组共学。注册时请使用本人可用的邮箱，保管好密码，在公共设备上使用后及时退出。</p>
      <h2>共同学习</h2>
      <p>请如实记录学习时长，尊重他人的邀请选择。请勿冒用他人身份、骚扰用户、发布违法内容或未经同意传播他人的学习资料。</p>
      <h2>分享与退出</h2>
      <p>你可以关闭推荐、拒绝邀请、解除搭子关系或退出小组。组长退出前需转让组长或解散小组。退出小组会撤回该组分享，个人打卡仍保留。</p>
      <RouterLink to="/privacy">查看隐私说明</RouterLink>
    </template>
    <template v-else>
      <h2>账号和登录</h2>
      <p>我们使用用户名、邮箱和密码哈希管理账号，用 Cookie 保持登录，并记录会话及登录失败情况以保护账号。未勾选“记住我”时使用会话 Cookie，服务端最长保留登录状态 12 小时。勾选后默认可保持 30 天。</p>
      <h2>哪些信息会被看到</h2>
      <p>目标和打卡默认仅自己可见。开启推荐后，其他用户可查看昵称、学习方向、标签、时段、学习方式与阶段。待处理邀请双方和现有搭子也能看到匹配资料。学校、专业、简介和邮箱不出现在推荐中。</p>
      <p>小组成员能看到成员昵称。分享打卡时，所选小组可看到昵称、日期和时长，正文需单独勾选。分享数据用于小组统计和排名，可在打卡页撤回。</p>
      <p>双人共学空间保存私信、约学和计划进度，仅限当前搭子双方查看。开启今日时长分享后，该搭子每天都能看到你的当天打卡总时长，直到你关闭分享或解除关系。解除后双方无法再访问该空间。</p>
      <h2>数据管理</h2>
      <p>线上服务使用 Render 和 Neon 托管应用与数据。你可以在个人中心修改档案、关闭邀请或退出全部设备。退出登录不会删除学习记录。</p>
      <RouterLink to="/terms">查看用户协议</RouterLink>
    </template>
    <RouterLink class="back" to="/auth">返回登录与注册</RouterLink>
  </main>
</template>

<style scoped>
.policy { max-width: 720px; margin: 5vh auto; padding: clamp(22px, 5vw, 56px); line-height: 1.85; }
h1 { margin: 24px 0; font-size: 28px; }
h2 { font-size: 18px; margin: 22px 0 6px; }
p { color: var(--text-secondary); margin: 0 0 14px; }
a { color: var(--primary); }
.back { display: block; margin-top: 16px; }
</style>

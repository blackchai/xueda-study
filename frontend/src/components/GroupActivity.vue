<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { activityApi, type Action, type ActivityKind, type Post } from '@/services/groupActivity'
import { ApiError } from '@/services/httpClient'

const props = defineProps<{ group: string; kind: ActivityKind; owner: boolean; count: number; checkinId?: string }>()
const emit = defineEmits<{ chat: []; expired: [] }>()
const items = ref<Post[]>([])
const page = ref(1), more = ref(false), busy = ref(false), error = ref('')
const body = ref(''), day = ref(''), starts = ref(''), minutes = ref(45)
const now = ref(Date.now()), today = ref('')
const isText = computed(() => props.kind === 'chat' || props.kind === 'review')
const labels = {
  chat: ['给全组发消息', '发送消息'], review: ['写下具体的建议或鼓励', '发表评价'],
  task: ['任务内容与完成标准', '发布全组任务'], session: ['自习主题、地点或线上方式', '发起自习'],
}
const label = computed(() => labels[props.kind])
const time = (s: string) => new Date(s).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const tomorrow = computed(() => today.value ? new Date(Date.parse(today.value) + 86400000).toISOString().slice(0, 10) : '')
let timer = 0, clock = 0, generation = 0, fetching = false, offset = 0
async function load(next = page.value) {
  const ticket = ++generation
  fetching = true
  try {
    const data = await activityApi.list(props.group, props.kind, next, props.checkinId)
    if (ticket !== generation) return
    if (!data.items.length && next > 1) return void load(next - 1)
    items.value = data.items
    more.value = data.more
    page.value = next
    today.value = data.today
    offset = Date.parse(data.now) - Date.now()
    now.value = Date.now() + offset
    if (!day.value) day.value = tomorrow.value
    error.value = ''
  } catch (e) {
    if (ticket !== generation) return
    if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
      items.value = []
      window.clearInterval(timer)
      emit('expired')
    }
    error.value = e instanceof Error ? e.message : '暂时无法更新，请重试'
  } finally { if (ticket === generation) fetching = false }
}
function refresh() {
  if (!document.hidden && !busy.value && !fetching) void load()
}
onMounted(() => {
  void load()
  timer = window.setInterval(refresh, props.kind === 'chat' ? 5000 : 20000)
  if (props.kind === 'session') clock = window.setInterval(() => { now.value = Date.now() + offset }, 1000)
  document.addEventListener('visibilitychange', refresh)
})
onBeforeUnmount(() => {
  generation++
  window.clearInterval(timer)
  window.clearInterval(clock)
  document.removeEventListener('visibilitychange', refresh)
})

async function save(action?: Action, post?: Post) {
  if (busy.value) return
  if (action === 'remove' && !await ElMessageBox.confirm('撤回后，组员将看不到这条内容及相关参与记录。', '撤回内容').then(() => true, () => false)) return
  busy.value = true
  try {
    if (action && post) {
      await activityApi.respond(props.group, post.id, action)
    } else {
      const kind = props.kind
      await activityApi.publish(props.group, {
        kind, body: body.value.trim(), checkinId: props.checkinId,
        day: kind === 'task' ? day.value : undefined,
        starts: kind === 'session' ? starts.value + ':00+08:00' : undefined,
        minutes: kind === 'session' ? minutes.value : undefined,
      })
      body.value = ''
      if (!isText.value) ElMessage.success('已发布并通知组员')
    }
    await load(action ? page.value : 1)
  } catch (e) { ElMessage.error(e instanceof Error ? e.message : '操作失败') }
  finally { busy.value = false }
}
function phase(post: Post) {
  const start = Date.parse(post.starts!)
  const remaining = Math.ceil((start + post.minutes! * 60000 - now.value) / 1000)
  if (remaining <= 0) return '已结束'
  if (now.value < start) return '待开始'
  return '剩余 ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
}
const mine = (p: Post) => p.people.find(m => m.mine)?.status
</script>

<template>
  <section class="activity" :data-kind="kind">
    <div class="line">
      <small>{{ kind === 'chat' ? '仅组员可见 · 每 5 秒更新 · 最新在上' : kind === 'review' ? '组内公开 · 请友善交流' : '北京时间 · 全组可见' }}</small>
      <el-button link @click="load()">刷新列表</el-button>
    </div>
    <el-alert v-if="error" type="warning" :title="error" :closable="false" />
    <form v-if="kind !== 'task' || owner" @submit.prevent="save()">
      <el-input v-model="body" :disabled="busy" :placeholder="label[0]" :aria-label="label[0]" :maxlength="1000" />
      <div class="line">
        <template v-if="kind === 'task'">
          <input v-model="day" type="date" :min="today" required aria-label="任务日期">
          <el-button text @click="day = tomorrow">明天</el-button>
        </template>
        <template v-if="kind === 'session'">
          <input v-model="starts" type="datetime-local" aria-label="自习开始时间" required>
          <label><input v-model.number="minutes" type="number" min="5" max="480" required aria-label="自习时长"> 分钟</label>
        </template>
        <el-button class="send" native-type="submit" type="primary" :loading="busy" :disabled="!body.trim()">{{ label[1] }}</el-button>
      </div>
    </form>
    <p v-else>组长统一发布任务，每位组员独立记录完成情况。</p>
    <p v-if="today && !items.length && !error">暂无{{ {chat: '消息', task: '全组任务', session: '自习安排', review: '评价'}[kind] }}</p>
    <article v-for="p in items" :key="p.id" :class="{ own: p.mine }">
      <div class="line">
        <b>{{ p.name }}{{ p.mine ? ' · 我' : '' }}</b><small>{{ time(p.at) }}</small>
        <el-button v-if="owner || p.mine" class="send" link :disabled="busy" @click="save('remove', p)">撤回</el-button>
      </div>
      <p>{{ p.body }}</p>
      <template v-if="kind === 'task'">
        <div class="line">
          <strong>{{ p.day }} {{ p.day === today ? '今天' : p.day === tomorrow ? '明天' : '' }}</strong>
          <span>{{ p.people.length }}/{{ count }} 人完成</span>
          <el-button size="small" type="primary" plain :disabled="busy" @click="save(mine(p) ? 'undo' : 'done', p)">{{ mine(p) ? '取消完成' : '标记完成' }}</el-button>
        </div>
        <el-progress :percentage="Math.round(p.people.length / Math.max(count, p.people.length, 1) * 100)" :show-text="false" />
      </template>
      <template v-if="kind === 'session'">
        <strong>{{ time(p.starts!) }} · {{ p.minutes }} 分钟 · {{ phase(p) }}</strong>
        <p>{{ p.people.length }} 人参加，{{ p.people.filter(m => m.status === 'present').length }} 人已签到</p>
        <div v-if="phase(p) !== '已结束'" class="line">
          <el-button v-if="phase(p) === '待开始' && !mine(p)" type="primary" :disabled="busy" @click="save('join', p)">报名自习</el-button>
          <el-button v-if="phase(p) !== '待开始' && mine(p) !== 'present'" type="primary" :disabled="busy" @click="save('arrive', p)">加入并签到</el-button>
          <el-button v-if="mine(p)" :disabled="busy" @click="save('withdraw', p)">退出本场</el-button>
          <el-button link type="primary" @click="emit('chat')">去群聊</el-button>
        </div>
      </template>
      <small v-if="p.people.length">{{ p.people.map(m => m.name + (m.status === 'present' ? ' ✓' : '')).join('、') }}</small>
    </article>
    <div v-if="more || page > 1" class="line">
      <el-button :disabled="page === 1" @click="load(page - 1)">上一页</el-button>
      第 {{ page }} 页
      <el-button :disabled="!more" @click="load(page + 1)">下一页</el-button>
    </div>
  </section>
</template>

<style scoped>
.activity { min-width: 0; font-size: 13px; overflow-wrap: anywhere; }
.line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; }
.line .send { margin-left: auto; }
form, article { padding: 12px; border-radius: 15px; margin: 10px 0; background: #f7f8fc; }
form { border: 1px solid var(--border-light); }
.own { background: #efefff; }
article strong { color: var(--primary-dark); }
small { color: var(--text-secondary); display: block; margin: 6px 0; }
p { white-space: pre-wrap; line-height: 1.65; margin: 8px 0; }
input { min-width: 0; max-width: 100%; background: white; padding: 8px; border: 1px solid var(--border-light); border-radius: 8px; color: inherit; }
input[type=number] { width: 74px; }
@media (prefers-reduced-motion: no-preference) { article { animation: panel-in 200ms ease-out; } }
</style>

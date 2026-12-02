import {
  BarChart3,
  Blocks,
  BookOpen,
  Bot,
  Circle,
  ClipboardList,
  Clock,
  Code2,
  Database,
  GitBranch,
  GraduationCap,
  Handshake,
  Layers,
  MapPin,
  Rocket,
  Search,
  Shield,
  Terminal,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react'

type IconProps = {
  name: string
  size?: number
  className?: string
}

const icons: Record<string, LucideIcon> = {
  bot: Bot,
  graduation: GraduationCap,
  mapPin: MapPin,
  location: MapPin,
  workflow: Workflow,
  database: Database,
  blocks: Blocks,
  users: Users,
  shield: Shield,
  chart: BarChart3,
  layers: Layers,
  terminal: Terminal,
  book: BookOpen,
  clipboard: ClipboardList,
  search: Search,
  rocket: Rocket,
  gitBranch: GitBranch,
  handshake: Handshake,
  clock: Clock,
  code: Code2,
}

export default function Icon({ name, size = 20, className = '' }: IconProps) {
  const Component = icons[name] ?? Circle
  return <Component size={size} className={className} strokeWidth={1.8} aria-hidden="true" />
}

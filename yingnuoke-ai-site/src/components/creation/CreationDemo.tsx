import type { CreationCapability } from '../../admin/api'
import type { CreationService } from '../../data/site'
import DemoShell from './DemoShell'
import {
  CoverView,
  EditView,
  ImageView,
  MusicView,
  PlanView,
  SubtitleView,
  VideoView,
} from './ResultViews'

type Values = Record<string, string>
type Choices = NonNullable<CreationService['demo']['choices']>

export default function CreationDemo({ service }: { service: CreationService }) {
  const { intro, fields, choices, resultLabel } = service.demo

  const renderResult = (values: Values) => {
    switch (service.id) {
      case 'text-to-image':
        return <ImageView values={values} choices={choices as Choices} />
      case 'text-to-video':
        return <VideoView values={values} choices={choices as Choices} />
      case 'marketing-plan':
        return <PlanView values={values} choices={choices as Choices} />
      case 'video-editing':
        return <EditView values={values} choices={choices as Choices} />
      case 'background-music':
        return <MusicView values={values} choices={choices as Choices} />
      case 'cover-template':
        return <CoverView values={values} choices={choices as Choices} />
      case 'auto-subtitle':
        return <SubtitleView values={values} choices={choices as Choices} />
      default:
        return <p className="text-sm text-ink-400">演示即将上线</p>
    }
  }

  return (
    <DemoShell
      capability={service.id as CreationCapability}
      intro={intro}
      fields={fields}
      choices={choices}
      resultLabel={resultLabel}
      renderResult={renderResult}
    />
  )
}

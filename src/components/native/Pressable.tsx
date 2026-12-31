import type { ComponentType } from 'react'
import { Pressable as RNPressable, type PressableProps } from 'react-native'

import { pressOnSpace } from '../../pressOnSpace'
import { type FeedbackExtraProps, useFeedbackHandlers } from '../../useFeedbackHandlers'

export type { PressableProps }

// withFeedback(RNPressable), plus Space on the web (see pressOnSpace).
export const Pressable: ComponentType<PressableProps & FeedbackExtraProps> = (props) => <RNPressable {...pressOnSpace(useFeedbackHandlers(props))} />

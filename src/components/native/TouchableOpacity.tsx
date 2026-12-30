import type { ComponentType } from 'react'
import { TouchableOpacity as RNTouchableOpacity, type TouchableOpacityProps } from 'react-native'

import type { FeedbackExtraProps } from '../../useFeedbackHandlers'
import { withFeedback } from '../../withFeedback'

export type { TouchableOpacityProps }

export const TouchableOpacity: ComponentType<TouchableOpacityProps & FeedbackExtraProps> = withFeedback<TouchableOpacityProps>(RNTouchableOpacity)

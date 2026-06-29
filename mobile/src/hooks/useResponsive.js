import { useEffect, useState } from 'react'
import { Dimensions } from 'react-native'
import { breakpoints } from '../theme'

export default function useResponsive() {
  const [state, setState] = useState({ width: Dimensions.get('window').width, height: Dimensions.get('window').height })

  useEffect(() => {
    const onChange = ({ window }) => setState({ width: window.width, height: window.height })
    const sub = Dimensions.addEventListener?.('change', onChange) || Dimensions.addEventListener('change', onChange)
    return () => {
      try { Dimensions.removeEventListener?.('change', onChange) } catch (e) {}
    }
  }, [])

  const { width, height } = state
  const isPortrait = height >= width
  const isSmallPhone = width <= breakpoints.smallPhone
  const isPhone = width <= breakpoints.largePhone
  const isTablet = width >= breakpoints.tablet

  return { width, height, isPortrait, isSmallPhone, isPhone, isTablet }
}

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Subscription } from 'rxjs';
import './AnimatedAiSeeLogo.css';
import { useTranslation } from 'react-i18next';

interface AnimatedAiSeeLogoProps {
  width?: number;
  height?: number;
}

const AnimatedAiSeeLogo: React.FC<AnimatedAiSeeLogoProps> = ({
  width = 133,
  height = 29,
}) => {
  const { t } = useTranslation();
  const [isAnimating, setIsAnimating] = useState(false);
  const animationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const subscriptionRef = useRef<Subscription | null>(null);

  const triggerAnimation = useCallback(() => {
    // Clear any existing animation timeout
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current);
    }

    // Force a reflow to restart animation
    setIsAnimating(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setIsAnimating(true);

        // Reset animation state after completion
        animationTimeoutRef.current = setTimeout(() => {
          setIsAnimating(false);
        }, 3500); // Total animation duration
      });
    });
  }, []);

  // Subscribe to inspection complete events via RxJS
  useEffect(() => {
    // Dynamic import to avoid circular dependency issues
    import('../../store/componentResultsStore').then(module => {
      const { inspectionCompleteSubject } = module;

      subscriptionRef.current = inspectionCompleteSubject.subscribe(() => {
        // Trigger animation on new inspection completion
        triggerAnimation();
      });
    });

    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, [triggerAnimation]);

  return (
    <div
      className={`animated-aisee-logo ${isAnimating ? 'is-animating' : ''}`}
      onClick={triggerAnimation}
      role="button"
      tabIndex={0}
      onKeyPress={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          triggerAnimation();
        }
      }}
      aria-label={t('logo.animate')}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 133 29"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="logo-svg"
      >
        <defs>
          {/* Gradient definitions */}
          <linearGradient
            id="animated-paint0"
            x1="3.64589"
            y1="-61.5046"
            x2="82.8387"
            y2="108.873"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#0090D4" />
            <stop offset="1" stopColor="#F5FF00" />
          </linearGradient>
          <linearGradient
            id="animated-paint1"
            x1="-60.1161"
            y1="-18.7762"
            x2="18.3839"
            y2="45.2238"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0.0982578" stopColor="#0090D4" />
            <stop offset="0.1521" stopColor="#0894CD" />
            <stop offset="0.2362" stopColor="#1E9EBA" />
            <stop offset="0.3403" stopColor="#43AE9A" />
            <stop offset="0.4601" stopColor="#75C56F" />
            <stop offset="0.5913" stopColor="#B5E237" />
            <stop offset="0.7102" stopColor="#F5FF00" />
          </linearGradient>

          {/* Glow filters for premium effect */}
          <filter id="glow-blue" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="glow-strong" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <clipPath id="clip0_animated">
            <rect width="132.637" height="28.1497" fill="white" />
          </clipPath>
        </defs>

        <g clipPath="url(#clip0_animated)">
          {/* Main logo - always visible */}
          <path
            d="M11.485 -14.5664H126.485C131.985 -14.5664 136.485 -10.0664 136.485 -4.56641V59.4336C136.485 64.9336 131.985 69.4336 126.485 69.4336H-36.515C-42.015 69.4336 -46.515 64.9336 -46.515 59.4336V46.4336"
            stroke="url(#animated-paint0)"
            strokeWidth="2"
          />
          <path
            d="M-52.515 -7.56641C-52.515 -13.0664 -48.015 -17.5664 -42.515 -17.5664H1.48499V-9.56641C1.48499 15.8336 -19.115 36.4336 -44.515 36.4336H-52.515V-7.56641Z"
            fill="url(#animated-paint1)"
          />
          <path
            d="M27.385 26.8335L17.085 2.13347H10.885L0.484985 26.8335H6.98499L8.68498 22.3335H19.085L20.785 26.8335H27.385ZM17.085 17.1335H10.785L13.885 9.03347L17.085 17.1335ZM35.585 26.8335V2.23347H29.485V26.9335L35.585 26.8335ZM42.185 20.4335C41.485 20.4335 40.885 20.6335 40.285 21.0335C39.785 21.4335 39.285 21.9335 39.085 22.5335C38.785 23.1335 38.785 23.8335 38.885 24.4335C38.985 25.0335 39.285 25.6335 39.785 26.1335C40.085 26.4335 40.485 26.7335 40.885 26.8335C41.285 27.0335 41.785 27.0335 42.185 27.0335C42.585 27.0335 43.085 26.9335 43.485 26.8335C43.885 26.6335 44.285 26.4335 44.585 26.1335C45.185 25.5335 45.585 24.6335 45.585 23.7335C45.585 22.8335 45.185 22.0335 44.585 21.4335C44.285 21.1335 43.885 20.8335 43.485 20.7335C43.085 20.5335 42.685 20.4335 42.185 20.4335ZM58.585 1.63347C56.085 1.53347 53.585 2.23347 51.485 3.73347C50.585 4.43347 49.885 5.23347 49.485 6.23347C49.085 7.23347 48.785 8.33347 48.785 9.43347C48.785 13.2335 50.985 15.5335 55.385 16.5335L60.585 17.6335C61.285 17.7335 61.885 18.0335 62.385 18.4335C62.585 18.6335 62.685 18.8335 62.785 19.0335C62.885 19.2335 62.885 19.5335 62.885 19.7335C62.885 20.1335 62.785 20.4335 62.685 20.7335C62.485 21.0335 62.285 21.3335 61.985 21.5335C61.285 21.9335 60.585 22.1335 59.785 22.2335C58.985 22.3335 58.185 22.1335 57.485 21.9335C56.785 21.6335 56.085 21.2335 55.585 20.6335C55.085 20.0335 54.685 19.3335 54.485 18.6335L48.185 19.8335C48.285 20.9335 48.685 22.0335 49.285 22.9335C49.885 23.9335 50.685 24.7335 51.685 25.3335C53.885 26.7335 56.385 27.4335 58.985 27.3335C61.585 27.4335 64.085 26.7335 66.285 25.2335C67.185 24.5335 67.985 23.7335 68.485 22.6335C68.985 21.6335 69.185 20.4335 69.185 19.3335C69.185 15.5335 66.885 13.1335 62.385 12.1335L57.285 11.0335C55.985 10.7335 55.285 10.0335 55.285 8.93347C55.285 8.63347 55.385 8.23347 55.485 7.93347C55.685 7.63347 55.885 7.33347 56.185 7.13347C56.885 6.63347 57.685 6.33347 58.585 6.43347C59.585 6.43347 60.585 6.73347 61.385 7.33347C62.185 7.93347 62.785 8.83347 62.885 9.93347L68.885 8.73347C68.485 6.63347 67.285 4.73347 65.485 3.43347C63.385 2.23347 60.985 1.53347 58.585 1.63347ZM91.885 21.6335H78.685V17.0335H90.685V12.1335H78.685V7.43347H91.685V2.23347H72.585V26.9335H91.785L91.885 21.6335ZM114.985 21.6335H101.785V17.0335H113.785V12.1335H101.785V7.43347H114.785V2.23347H95.685V26.9335H114.885V21.6335H114.985Z"
            fill="currentColor"
          />
          <path
            d="M123.685 3.0334V2.2334H118.985V3.0334H120.885V7.6334H121.885V3.0334H123.685ZM130.485 7.6334V2.2334H129.485L127.485 6.1334L125.585 2.2334H124.585V7.6334H125.485V4.0334L127.285 7.6334H127.885L129.685 4.0334V7.6334H130.485Z"
            fill="currentColor"
          />

          {/* Animated overlay border - only visible during animation */}
          <path
            className="stroke-path stroke-border"
            d="M11.485 -14.5664H126.485C131.985 -14.5664 136.485 -10.0664 136.485 -4.56641V59.4336C136.485 64.9336 131.985 69.4336 126.485 69.4336H-36.515C-42.015 69.4336 -46.515 64.9336 -46.515 59.4336V46.4336"
            stroke="url(#animated-paint0)"
            strokeWidth="3"
            fill="none"
            filter="url(#glow-strong)"
          />
        </g>
      </svg>

      {/* Particle effects */}
      <div className="particles">
        {[...Array(12)].map((_, i) => (
          <div key={i} className={`particle particle-${i + 1}`} />
        ))}
      </div>
    </div>
  );
};

export default AnimatedAiSeeLogo;

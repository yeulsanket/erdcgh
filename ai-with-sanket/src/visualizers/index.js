import LinearRegressionLab from './ml/LinearRegressionLab';
import LogisticRegressionLab from './ml/LogisticRegressionLab';
import KNNLab from './ml/KNNLab';
import DecisionTreeLab from './ml/DecisionTreeLab';
import RandomForestLab from './ml/RandomForestLab';
import SVMLab from './ml/SVMLab';
import NaiveBayesLab from './ml/NaiveBayesLab';
import GradientBoostingLab from './ml/GradientBoostingLab';
import KMeansLab from './ml/KMeansLab';
import DBSCANLab from './ml/DBSCANLab';
import PCALab from './ml/PCALab';

import PerceptronLab from './dl/PerceptronLab';
import MLPLab from './dl/MLPLab';
import OptimizersLab from './dl/OptimizersLab';
import CNNLab from './dl/CNNLab';
import RNNLSTMLab from './dl/RNNLSTMLab';
import TransformerLab from './dl/TransformerLab';
import AutoencoderLab from './dl/AutoencoderLab';
import GANLab from './dl/GANLab';

export const VISUALIZER_MAP = {
  'linear-regression': LinearRegressionLab,
  'logistic-regression': LogisticRegressionLab,
  knn: KNNLab,
  'decision-tree': DecisionTreeLab,
  'random-forest': RandomForestLab,
  svm: SVMLab,
  'naive-bayes': NaiveBayesLab,
  'gradient-boosting': GradientBoostingLab,
  kmeans: KMeansLab,
  dbscan: DBSCANLab,
  pca: PCALab,
  perceptron: PerceptronLab,
  mlp: MLPLab,
  optimizers: OptimizersLab,
  cnn: CNNLab,
  'rnn-lstm': RNNLSTMLab,
  transformer: TransformerLab,
  autoencoder: AutoencoderLab,
  gan: GANLab,
};

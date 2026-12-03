---
title: Sigmoid
docType: concept
description: See how the logistic sigmoid turns a raw score into a signal between zero and one.
summary: The logistic sigmoid is an S-shaped function that turns a raw score into a signal between zero and one.
terms: [logistic sigmoid]
order: 10
---

The logistic sigmoid turns a raw score into a signal between zero and one. A neural network can use it to keep a unit’s output within that range, even when the input score is very large.

## The idea

An input of zero gives 0.5. As the input goes farther below or above zero, the output gets closer to zero or one, respectively. The curve flattens at both ends, so increasing an already large score barely changes the output. This is called **saturation**. You can check the curve against the [logistic sigmoid definition and examples](https://www.tensorflow.org/api_docs/python/tf/math/sigmoid).

## An example

![An S-shaped curve rises from near zero to near one and crosses 0.5 at an input of zero.](./sigmoid.svg "The curve rises fastest near the centre and flattens at both ends.")

The Iris Flower Species sample includes measurements such as petal width. Imagine a unit gives petals 0.3, 1.3 and 2.3 centimetres wide raw scores of −3, 0 and 3. Read those scores on the graph. The corresponding outputs are about 0.05, 0.5 and 0.95. These outputs are signals the unit passes on to the next layer. [Iris dataset description](https://archive.ics.uci.edu/dataset/53/iris)

## Where it matters

In a hidden layer, the flat ends can slow learning because a change in the input has little effect on the output. Read about the [activation setting](/help/models/neural-networks/activation) to compare the logistic curve with other ways a unit can pass along a signal. [Deep Learning, chapter 6, section 6.3.2](https://www.deeplearningbook.org/contents/mlp.html)
